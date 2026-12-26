/**
 * Local UI/UX preview API server backed by persistent PGlite (no Docker/PostgreSQL needed).
 * Lives outside src/ so production builds never depend on @electric-sql/pglite.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { createApp } from '../src/app.js';
import type { AppDatabase } from '../src/db/client.js';
import * as schema from '../src/db/schema.js';
import { seedDatabase } from '../src/db/seed.js';
import { exportSnapshot, snapshotFile } from '../src/db/snapshot.js';
import { createSubprocessLogParser } from '../src/services/logParserRunner.js';
import { createLocalDiskStorage } from '../src/services/storage.js';
import { lockDataDir } from './lockDataDir.js';

try {
  process.loadEnvFile?.(resolve('../../.env'));
} catch {
  // Optional in local preview mode.
}

const dataDir = resolve(process.env.PGLITE_DATA_DIR ?? './tmp/pglite');
const storageDir = resolve(process.env.LOCAL_STORAGE_DIR ?? './tmp/local-storage');
const tempUploadDir = resolve('./tmp/uploads');
const port = Number(process.env.PORT ?? 3001);
const venvPython = resolve(
  '../../services/log-parser/.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
);

async function applyMigrations(client: PGlite) {
  await client.exec(`
    CREATE TABLE IF NOT EXISTS __local_migrations (
      file_name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  const drizzleDir = resolve('./drizzle');
  const sqlFiles = readdirSync(drizzleDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of sqlFiles) {
    const check = await client.query<{ file_name: string }>(
      'SELECT file_name FROM __local_migrations WHERE file_name = $1',
      [file],
    );
    if (check.rows.length > 0) continue;

    const raw = readFileSync(join(drizzleDir, file), 'utf-8');
    for (const stmt of raw.split('--> statement-breakpoint')) {
      const trimmed = stmt.trim();
      if (trimmed) await client.exec(trimmed);
    }
    await client.query('INSERT INTO __local_migrations (file_name) VALUES ($1)', [file]);
    console.log(`[dev:local] Applied migration: ${file}`);
  }
}

async function main() {
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(storageDir, { recursive: true });
  mkdirSync(tempUploadDir, { recursive: true });

  await lockDataDir(dataDir); // before PGlite opens the folder, not after the HTTP port fails
  const client = new PGlite(dataDir);
  await client.waitReady.catch((err) => {
    throw new Error(`PGlite cannot open ${dataDir}; the folder is likely damaged. Move it aside to start fresh.`, {
      cause: err,
    });
  });
  await applyMigrations(client);

  const db = drizzle(client, { schema }) as unknown as AppDatabase;
  const storage = createLocalDiskStorage(storageDir);
  const { leaderUsername } = await seedDatabase(db, storage, { snapshot: snapshotFile });
  const saveSetup = () =>
    exportSnapshot(db, snapshotFile).catch((err) => console.error('[dev:local] Setup not saved to seed file:', err));
  await saveSetup();

  const app = createApp({
    db,
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? 'local-preview-access-secret-32-chars',
    cookieSecure: false,
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    storage,
    tempUploadDir,
    logParser: createSubprocessLogParser({
      pythonBin: process.env.PYTHON_BIN ?? (existsSync(venvPython) ? venvPython : 'python'),
      scriptPath: resolve(process.env.LOG_PARSER_SCRIPT ?? '../../services/log-parser/parse_log.py'),
    }),
  });

  // Every successful change rewrites the seed file, so nothing has to be run before moving to a server.
  const fetch = async (req: Request, env: unknown) => {
    const res = await app.fetch(req, env as object);
    if (req.method !== 'GET' && res.ok) await saveSetup();
    return res;
  };

  const server = serve({ fetch, port }, (info) => {
    console.log('');
    console.log(`ESPYRO Base LOCAL PREVIEW API (PGlite) listening on http://localhost:${info.port}`);
    console.log(`Data persisted at : ${dataDir}`);
    console.log(`Leader username   : ${leaderUsername}`);
    console.log(`Setup saved to    : ${snapshotFile}`);
    console.log('Reset all data    : stop server, delete apps/api/tmp/pglite, run again.');
    console.log('');
  });

  const shutdown = async () => {
    server.close();
    await client.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('[dev:local] Failed to start:', err);
  process.exit(1);
});
