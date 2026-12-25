import { and, desc, eq, ilike, inArray, isNull } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import { z } from 'zod';
import {
  canManageDivision,
  createNoteSchema,
  slugifyTitle,
  updateNoteSchema,
  updateNoteStatusSchema,
} from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import {
  divisions,
  noteAttachments,
  noteRevisions,
  noteTags,
  researchNotes,
  subteams,
  tags,
  users,
} from '../db/schema.js';
import { jsonError } from '../lib/errors.js';
import type { AppVariables } from '../middleware/auth.js';

const attachSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  fileSizeBytes: z.coerce.number().int().min(0),
  storageKey: z.string().min(1),
});

export function createNoteRoutes(db: AppDatabase, requireAuth: MiddlewareHandler<{ Variables: AppVariables }>) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use('*', requireAuth);

  const requireNoteManager: MiddlewareHandler<{ Variables: AppVariables }> = async (c, next) => {
    const [note] = await db
      .select({ divisionId: researchNotes.divisionId })
      .from(researchNotes)
      .where(and(eq(researchNotes.id, c.req.param('id')!), isNull(researchNotes.archivedAt)))
      .limit(1);
    if (!note) return jsonError(c, 404, 'Catatan tidak ditemukan.');
    if (!canManageDivision(c.get('authUser'), note.divisionId)) {
      return jsonError(c, 403, 'Hanya Leader atau ketua divisi catatan ini yang dapat melakukannya.');
    }
    await next();
  };

  async function enrichNotes<T extends Omit<typeof researchNotes.$inferSelect, 'contentJson'> & { contentJson?: unknown }>(rows: T[]) {
    if (rows.length === 0) return [];
    const [divList, subList, userList, tagList, relTags] = await Promise.all([
      db.select().from(divisions),
      db.select().from(subteams),
      db.select({ id: users.id, fullName: users.fullName }).from(users),
      db.select().from(tags),
      db
        .select()
        .from(noteTags)
        .where(inArray(noteTags.noteId, rows.map((r) => r.id))),
    ]);

    const divMap = new Map(divList.map((d) => [d.id, d.name]));
    const subMap = new Map(subList.map((s) => [s.id, s.name]));
    const userMap = new Map(userList.map((u) => [u.id, u.fullName]));
    const tagMap = new Map(tagList.map((t) => [t.id, t]));
    const tagsByNote = new Map<string, (typeof tags.$inferSelect)[]>();
    for (const rel of relTags) {
      const t = tagMap.get(rel.tagId);
      if (!t) continue;
      const list = tagsByNote.get(rel.noteId) ?? [];
      list.push(t);
      tagsByNote.set(rel.noteId, list);
    }

    return rows.map((n) => ({
      ...n,
      divisionName: divMap.get(n.divisionId) ?? '-',
      subteamName: n.subteamId ? (subMap.get(n.subteamId) ?? null) : null,
      authorName: userMap.get(n.authorId) ?? '-',
      lastEditorName: userMap.get(n.lastEditedBy) ?? '-',
      reviewedByName: n.reviewedBy ? (userMap.get(n.reviewedBy) ?? null) : null,
      tags: tagsByNote.get(n.id) ?? [],
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
      reviewedAt: n.reviewedAt ? n.reviewedAt.toISOString() : null,
    }));
  }

  router.get('/', async (c) => {
    const divisionId = c.req.query('divisionId');
    const subteamId = c.req.query('subteamId');
    const status = c.req.query('status');
    const tagId = c.req.query('tagId');
    const search = (c.req.query('search') ?? '').trim();

    const conditions = [isNull(researchNotes.archivedAt)];
    if (divisionId) conditions.push(eq(researchNotes.divisionId, divisionId));
    if (subteamId) conditions.push(eq(researchNotes.subteamId, subteamId));
    if (status) conditions.push(eq(researchNotes.status, status));
    if (search) {
      const escaped = search.replace(/[\\%_]/g, '\\$&');
      conditions.push(ilike(researchNotes.title, `%${escaped}%`));
    }

    // Omit contentJson from list responses to avoid transferring large BlockNote trees when unused.
    const rows = await db
      .select({
        id: researchNotes.id,
        clientUuid: researchNotes.clientUuid,
        title: researchNotes.title,
        slug: researchNotes.slug,
        divisionId: researchNotes.divisionId,
        subteamId: researchNotes.subteamId,
        status: researchNotes.status,
        version: researchNotes.version,
        authorId: researchNotes.authorId,
        lastEditedBy: researchNotes.lastEditedBy,
        leaderReviewNote: researchNotes.leaderReviewNote,
        reviewedBy: researchNotes.reviewedBy,
        reviewedAt: researchNotes.reviewedAt,
        archivedAt: researchNotes.archivedAt,
        createdAt: researchNotes.createdAt,
        updatedAt: researchNotes.updatedAt,
      })
      .from(researchNotes)
      .where(and(...conditions))
      .orderBy(desc(researchNotes.updatedAt));

    let items = await enrichNotes(rows);
    if (tagId) items = items.filter((n) => n.tags.some((t) => t.id === tagId));

    return c.json({ ok: true, items });
  });

  router.post('/', async (c) => {
    const parsed = createNoteSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data catatan tidak valid.');
    const input = parsed.data;
    const authUser = c.get('authUser');

    if (input.clientUuid) {
      const [existing] = await db.select().from(researchNotes).where(eq(researchNotes.clientUuid, input.clientUuid)).limit(1);
      if (existing) {
        const [enriched] = await enrichNotes([existing]);
        return c.json({ ok: true, idempotent: true, note: enriched });
      }
    }

    const created = await db.transaction(async (tx) => {
      const [note] = await tx
        .insert(researchNotes)
        .values({
          clientUuid: input.clientUuid ?? null,
          title: input.title,
          slug: slugifyTitle(input.title),
          contentJson: input.contentJson,
          divisionId: input.divisionId,
          subteamId: input.subteamId ?? null,
          status: 'DRAFT',
          version: 1,
          authorId: authUser.id,
          lastEditedBy: authUser.id,
        })
        .returning();

      if (input.tagIds.length > 0) {
        await tx
          .insert(noteTags)
          .values(input.tagIds.map((tagId) => ({ noteId: note!.id, tagId })))
          .onConflictDoNothing();
      }
      return note!;
    });

    const [enriched] = await enrichNotes([created]);
    return c.json({ ok: true, idempotent: false, note: enriched }, 201);
  });

  router.get('/:id', async (c) => {
    const id = c.req.param('id');
    const [row] = await db
      .select()
      .from(researchNotes)
      .where(and(eq(researchNotes.id, id), isNull(researchNotes.archivedAt)))
      .limit(1);
    if (!row) return jsonError(c, 404, 'Catatan tidak ditemukan.');
    const [enriched] = await enrichNotes([row]);
    const attachments = await db
      .select()
      .from(noteAttachments)
      .where(eq(noteAttachments.noteId, id))
      .orderBy(desc(noteAttachments.createdAt));

    return c.json({
      ok: true,
      note: enriched,
      attachments: attachments.map((a) => ({
        ...a,
        url: `/api/v1/uploads/object/${encodeURIComponent(a.storageKey)}`,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  });

  // Optimistic locking + automatic snapshot & VERIFIED -> NEEDS_REVIEW downgrade when the editor does not lead the note's division
  router.patch('/:id', async (c) => {
    const id = c.req.param('id');
    const parsed = updateNoteSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data update catatan tidak valid.');
    const input = parsed.data;
    const authUser = c.get('authUser');

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(researchNotes)
        .where(and(eq(researchNotes.id, id), isNull(researchNotes.archivedAt)))
        .limit(1);
      if (!existing) return { kind: 'not_found' as const };
      if (existing.version !== input.version) {
        return { kind: 'conflict' as const, existing };
      }

      if (existing.status === 'VERIFIED') {
        await tx.insert(noteRevisions).values({
          noteId: existing.id,
          version: existing.version,
          previousStatus: existing.status,
          title: existing.title,
          contentJson: existing.contentJson,
          editedBy: authUser.id,
        });
      }

      // Both ends of a move count, so a leader cannot pull another division's Verified note into their own.
      const managesNote =
        canManageDivision(authUser, existing.divisionId) &&
        canManageDivision(authUser, input.divisionId ?? existing.divisionId);
      const downgraded = existing.status === 'VERIFIED' && !managesNote;
      const nextStatus = downgraded ? 'NEEDS_REVIEW' : existing.status;

      const [updated] = await tx
        .update(researchNotes)
        .set({
          title: input.title ?? existing.title,
          slug: input.title ? slugifyTitle(input.title) : existing.slug,
          contentJson: input.contentJson ?? existing.contentJson,
          divisionId: input.divisionId ?? existing.divisionId,
          subteamId: input.subteamId === undefined ? existing.subteamId : input.subteamId,
          status: nextStatus,
          version: existing.version + 1,
          lastEditedBy: authUser.id,
          updatedAt: new Date(),
        })
        .where(and(eq(researchNotes.id, id), eq(researchNotes.version, input.version)))
        .returning();

      if (!updated) {
        // Concurrent writer won the version race; roll back revision insert by throwing inside a sentinel.
        const [latest] = await tx.select().from(researchNotes).where(eq(researchNotes.id, id)).limit(1);
        throw { _conflict: latest ?? existing };
      }

      if (input.tagIds !== undefined) {
        await tx.delete(noteTags).where(eq(noteTags.noteId, id));
        if (input.tagIds.length > 0) {
          await tx
            .insert(noteTags)
            .values(input.tagIds.map((tagId) => ({ noteId: id, tagId })))
            .onConflictDoNothing();
        }
      }

      return { kind: 'ok' as const, note: updated, downgraded };
    }).catch((err) => {
      if (err && typeof err === 'object' && '_conflict' in err) {
        return { kind: 'conflict' as const, existing: (err as { _conflict: typeof researchNotes.$inferSelect })._conflict };
      }
      throw err;
    });

    if (result.kind === 'not_found') return jsonError(c, 404, 'Catatan tidak ditemukan.');
    if (result.kind === 'conflict') {
      const [current] = await enrichNotes([result.existing]);
      return c.json(
        {
          ok: false,
          error: 'Catatan telah diperbarui oleh anggota lain. Pilih versi yang akan disimpan.',
          currentNote: current,
        },
        409,
      );
    }

    const [enriched] = await enrichNotes([result.note]);
    return c.json({ ok: true, downgraded: result.downgraded, note: enriched });
  });

  router.patch('/:id/status', requireNoteManager, async (c) => {
    const id = c.req.param('id');
    const parsed = updateNoteStatusSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Status tidak valid.');
    if (parsed.data.status === 'NEEDS_REVIEW' && !parsed.data.leaderReviewNote?.trim()) {
      return jsonError(c, 400, 'Catatan review wajib diisi saat memilih Needs Review.');
    }

    const [updated] = await db
      .update(researchNotes)
      .set({
        status: parsed.data.status,
        leaderReviewNote: parsed.data.leaderReviewNote ?? null,
        reviewedBy: c.get('authUser').id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(researchNotes.id, id), isNull(researchNotes.archivedAt)))
      .returning();
    if (!updated) return jsonError(c, 404, 'Catatan tidak ditemukan.');

    const [enriched] = await enrichNotes([updated]);
    return c.json({ ok: true, note: enriched });
  });

  router.get('/:id/revisions', async (c) => {
    const rows = await db
      .select({
        id: noteRevisions.id,
        noteId: noteRevisions.noteId,
        version: noteRevisions.version,
        previousStatus: noteRevisions.previousStatus,
        title: noteRevisions.title,
        contentJson: noteRevisions.contentJson,
        createdAt: noteRevisions.createdAt,
        editedByName: users.fullName,
      })
      .from(noteRevisions)
      .innerJoin(users, eq(noteRevisions.editedBy, users.id))
      .where(eq(noteRevisions.noteId, c.req.param('id')))
      .orderBy(desc(noteRevisions.version));

    return c.json({
      ok: true,
      items: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    });
  });

  router.post('/:id/revisions/:revId/restore', requireNoteManager, async (c) => {
    const noteId = c.req.param('id');
    const revId = c.req.param('revId');
    const authUser = c.get('authUser');

    const restored = await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(researchNotes)
        .where(and(eq(researchNotes.id, noteId), isNull(researchNotes.archivedAt)))
        .limit(1);
      if (!current) return null;

      const [rev] = await tx
        .select()
        .from(noteRevisions)
        .where(and(eq(noteRevisions.id, revId), eq(noteRevisions.noteId, noteId)))
        .limit(1);
      if (!rev) return null;

      await tx.insert(noteRevisions).values({
        noteId: current.id,
        version: current.version,
        previousStatus: current.status,
        title: current.title,
        contentJson: current.contentJson,
        editedBy: authUser.id,
      });

      const [updated] = await tx
        .update(researchNotes)
        .set({
          title: rev.title,
          slug: slugifyTitle(rev.title),
          contentJson: rev.contentJson,
          status: rev.previousStatus,
          version: current.version + 1,
          lastEditedBy: authUser.id,
          reviewedBy: authUser.id,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(researchNotes.id, noteId))
        .returning();
      return updated!;
    });

    if (!restored) return jsonError(c, 404, 'Catatan atau revisi tidak ditemukan.');
    const [enriched] = await enrichNotes([restored]);
    return c.json({ ok: true, note: enriched });
  });

  router.post('/:id/attachments', async (c) => {
    const noteId = c.req.param('id');
    const parsed = attachSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, 'Metadata lampiran tidak valid.');

    const [created] = await db
      .insert(noteAttachments)
      .values({
        noteId,
        ...parsed.data,
        uploadedBy: c.get('authUser').id,
      })
      .returning();

    return c.json(
      {
        ok: true,
        attachment: {
          ...created!,
          url: `/api/v1/uploads/object/${encodeURIComponent(created!.storageKey)}`,
          createdAt: created!.createdAt.toISOString(),
        },
      },
      201,
    );
  });

  router.delete('/:id', requireNoteManager, async (c) => {
    const [archived] = await db
      .update(researchNotes)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(researchNotes.id, c.req.param('id')))
      .returning({ id: researchNotes.id });
    if (!archived) return jsonError(c, 404, 'Catatan tidak ditemukan.');
    return c.json({ ok: true, id: archived.id });
  });

  return router;
}
