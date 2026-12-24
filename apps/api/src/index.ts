import { resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { createDb } from './db/client.js';
import { createSubprocessLogParser } from './services/logParserRunner.js';
import { createStorageFromEnv } from './services/storage.js';

try {
  process.loadEnvFile?.();
} catch {
  // Ignore when .env does not exist and env vars are injected by Docker/shell.
}

const databaseUrl = process.env.DATABASE_URL ?? 'postgres://espyro:espyro_dev_pw@localhost:5432/espyro_base';
const port = Number(process.env.PORT ?? 3001);
const jwtAccessSecret = process.env.JWT_ACCESS_SECRET ?? 'dev-only-change-in-production-espyro-access';
const cookieSecure = process.env.COOKIE_SECURE === 'true';
const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
const tempUploadDir = resolve(process.env.TEMP_UPLOAD_DIR ?? './tmp/uploads');

if (process.env.NODE_ENV === 'production' && !process.env.JWT_ACCESS_SECRET) {
  throw new Error('JWT_ACCESS_SECRET must be set in production.');
}

const storage = createStorageFromEnv();

const logParser = createSubprocessLogParser({
  pythonBin: process.env.PYTHON_BIN ?? 'python3',
  scriptPath: resolve(process.env.LOG_PARSER_SCRIPT ?? '../../services/log-parser/parse_log.py'),
});

const { db } = createDb(databaseUrl);
const app = createApp({ db, jwtAccessSecret, cookieSecure, corsOrigin, storage, tempUploadDir, logParser });

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`ESPYRO Base API listening on http://localhost:${info.port}`);
});
