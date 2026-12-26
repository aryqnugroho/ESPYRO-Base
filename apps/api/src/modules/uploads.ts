import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { and, eq, isNull, lt } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import { initUploadSchema } from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import { uploadSessions } from '../db/schema.js';
import { jsonError } from '../lib/errors.js';
import type { AppVariables } from '../middleware/auth.js';
import type { LogParserRunner } from '../services/logParserRunner.js';
import { isSafeStorageKey, type ObjectStorage } from '../services/storage.js';

const INLINE_SAFE_MIME = /^(image\/(png|jpeg|gif|webp|avif)|application\/pdf)$/i;

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_').slice(0, 80) || 'file';
}

async function appendFileStream(srcPath: string, dest: ReturnType<typeof createWriteStream>) {
  await pipeline(createReadStream(srcPath), dest, { end: false });
}

export function createUploadRoutes(
  db: AppDatabase,
  requireAuth: MiddlewareHandler<{ Variables: AppVariables }>,
  opts: {
    storage: ObjectStorage;
    tempUploadDir: string;
    logParser: LogParserRunner;
  },
) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use('*', requireAuth);

  router.post('/init', async (c) => {
    const parsed = initUploadSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Parameter upload tidak valid.');
    }
    const { purpose, fileName, mimeType, totalSizeBytes, chunkSizeBytes } = parsed.data;
    const totalChunks = Math.max(1, Math.ceil(totalSizeBytes / chunkSizeBytes));
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000);

    // Best-effort cleanup of abandoned temp upload directories.
    void db
      .select({ id: uploadSessions.id })
      .from(uploadSessions)
      .where(and(lt(uploadSessions.expiresAt, new Date()), isNull(uploadSessions.completedAt)))
      .then(async (expired) => {
        for (const s of expired) {
          await rm(join(opts.tempUploadDir, s.id), { recursive: true, force: true }).catch(() => undefined);
          await db.delete(uploadSessions).where(eq(uploadSessions.id, s.id));
        }
      })
      .catch(() => undefined);

    const [session] = await db
      .insert(uploadSessions)
      .values({
        purpose,
        fileName,
        mimeType,
        totalSizeBytes,
        chunkSizeBytes,
        totalChunks,
        receivedChunksJson: [],
        createdBy: c.get('authUser').id,
        expiresAt,
      })
      .returning();

    return c.json(
      {
        ok: true,
        uploadId: session!.id,
        chunkSizeBytes: session!.chunkSizeBytes,
        totalChunks: session!.totalChunks,
      },
      201,
    );
  });

  router.put('/:uploadId/chunk/:index', async (c) => {
    const uploadId = c.req.param('uploadId');
    const index = Number(c.req.param('index'));
    if (!Number.isInteger(index) || index < 0) {
      return jsonError(c, 400, 'Index chunk tidak valid.');
    }

    const [session] = await db
      .select()
      .from(uploadSessions)
      .where(and(eq(uploadSessions.id, uploadId), eq(uploadSessions.createdBy, c.get('authUser').id)))
      .limit(1);
    if (!session) return jsonError(c, 404, 'Sesi upload tidak ditemukan.');
    if (session.completedAt) return jsonError(c, 409, 'Sesi upload sudah selesai.');
    if (index >= session.totalChunks) return jsonError(c, 400, 'Index chunk melebihi totalChunks.');

    const bytes = Buffer.from(await c.req.arrayBuffer());
    if (bytes.byteLength > session.chunkSizeBytes + 1024) {
      return jsonError(c, 413, 'Ukuran chunk melebihi batas yang diizinkan.');
    }

    const chunkDir = join(opts.tempUploadDir, uploadId);
    await mkdir(chunkDir, { recursive: true });
    await writeFile(join(chunkDir, `chunk-${index}`), bytes);

    return c.json({ ok: true, index, totalChunks: session.totalChunks });
  });

  router.post('/:uploadId/complete', async (c) => {
    const uploadId = c.req.param('uploadId');
    const body = (await c.req.json().catch(() => ({}))) as {
      airframeCode?: string;
      flightCode?: string;
      flightDate?: string;
    };

    const [session] = await db
      .select()
      .from(uploadSessions)
      .where(and(eq(uploadSessions.id, uploadId), eq(uploadSessions.createdBy, c.get('authUser').id)))
      .limit(1);
    if (!session) return jsonError(c, 404, 'Sesi upload tidak ditemukan.');
    if (session.completedAt) return jsonError(c, 409, 'Sesi upload sudah diselesaikan.');

    const chunkDir = join(opts.tempUploadDir, uploadId);
    const safeName = sanitizeSegment(session.fileName);
    const ext = safeName.match(/(\.[a-zA-Z0-9]+)$/)?.[1]?.toLowerCase() ?? '';
    // The log parser picks its format from the extension, so the temp file has to carry it.
    const assembledPath = join(chunkDir, `assembled${ext}`);

    // Verify chunk presence directly on disk so parallel chunk PUTs cannot drop indexes.
    for (let i = 0; i < session.totalChunks; i++) {
      const exists = await stat(join(chunkDir, `chunk-${i}`)).then(() => true, () => false);
      if (!exists) {
        return jsonError(c, 400, `Chunk ke-${i} belum diterima.`);
      }
    }

    try {
      const dest = createWriteStream(assembledPath);
      try {
        for (let i = 0; i < session.totalChunks; i++) {
          await appendFileStream(join(chunkDir, `chunk-${i}`), dest);
        }
        await new Promise<void>((resolve, reject) => {
          dest.end((err?: Error | null) => (err ? reject(err) : resolve()));
        });
      } catch (err) {
        dest.destroy();
        throw err;
      }

      const { size: fileSizeBytes } = await stat(assembledPath);

      let storageKey: string;
      if (session.purpose === 'FLIGHT_LOG') {
        const date = sanitizeSegment(body.flightDate ?? new Date().toISOString().slice(0, 10));
        const af = sanitizeSegment(body.airframeCode ?? 'AIRFRAME');
        const fl = sanitizeSegment(body.flightCode ?? randomUUID().slice(0, 8));
        storageKey = `flight-logs/${date}_${af}_${fl}${ext || '.bin'}`;
      } else if (session.purpose === 'NOTE_IMAGE') {
        storageKey = `note-images/${randomUUID()}_${safeName}`;
      } else {
        storageKey = `note-attachments/${randomUUID()}_${safeName}`;
      }

      await opts.storage.putFile(storageKey, assembledPath, session.mimeType);

      let parsedMetrics = null;
      let dataSource: 'MANUAL' | 'BIN_PARSED' | 'TLOG_PARSED' = 'MANUAL';
      let warnings: string[] = [];

      if (session.purpose === 'FLIGHT_LOG' && (ext === '.bin' || ext === '.tlog')) {
        const parsed = await opts.logParser(assembledPath, session.fileName);
        parsedMetrics = parsed.metrics;
        warnings = parsed.warnings;
        if (parsed.ok) {
          dataSource = parsed.format === 'TLOG' ? 'TLOG_PARSED' : 'BIN_PARSED';
        }
      }

      await db.update(uploadSessions).set({ completedAt: new Date() }).where(eq(uploadSessions.id, uploadId));

      return c.json({
        ok: true,
        storageKey,
        fileName: session.fileName,
        mimeType: session.mimeType,
        fileSizeBytes,
        url: `/api/v1/uploads/object/${encodeURIComponent(storageKey)}`,
        dataSource,
        parsedMetrics,
        warnings,
      });
    } finally {
      await rm(chunkDir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  router.get('/object/:key', async (c) => {
    const key = decodeURIComponent(c.req.param('key'));
    if (!isSafeStorageKey(key)) return jsonError(c, 400, 'Key tidak valid.');
    const obj = await opts.storage.getObject(key);
    if (!obj) return jsonError(c, 404, 'File tidak ditemukan.');
    const safeInline = INLINE_SAFE_MIME.test(obj.contentType);
    const headers: Record<string, string> = {
      'Content-Type': safeInline ? obj.contentType : 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    };
    if (!safeInline) {
      headers['Content-Disposition'] = 'attachment';
    }
    return new Response(new Uint8Array(obj.body), {
      status: 200,
      headers,
    });
  });

  return router;
}
