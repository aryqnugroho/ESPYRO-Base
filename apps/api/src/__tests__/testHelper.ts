import { mkdtempSync } from 'node:fs';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { createApp } from '../app.js';
import type { AppDatabase } from '../db/client.js';
import * as schema from '../db/schema.js';
import { seedDatabase } from '../db/seed.js';
import type { LogParserRunner } from '../services/logParserRunner.js';
import { createLocalDiskStorage } from '../services/storage.js';

export async function createTestApp(opts: { logParser?: LogParserRunner } = {}) {
  const client = new PGlite();
  const drizzleDir = join(process.cwd(), 'drizzle');
  const sqlFiles = readdirSync(drizzleDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  if (sqlFiles.length === 0) {
    throw new Error('No Drizzle SQL migration files found in apps/api/drizzle.');
  }
  for (const file of sqlFiles) {
    const raw = readFileSync(join(drizzleDir, file), 'utf-8');
    for (const stmt of raw.split('--> statement-breakpoint')) {
      const trimmed = stmt.trim();
      if (trimmed) await client.exec(trimmed);
    }
  }
  const db = drizzle(client, { schema }) as unknown as AppDatabase;
  const workDir = mkdtempSync(join(tmpdir(), 'espyro-test-'));
  const storage = createLocalDiskStorage(join(workDir, 'storage'));
  await seedDatabase(db, storage, { leaderUsername: 'leader', leaderPassword: 'Password123!' });

  const defaultParser: LogParserRunner =
    opts.logParser ??
    (async (filePath, fileName) => ({
      ok: /\.(bin|tlog)$/.test(filePath), // parse_log.py rejects a path without one of these
      format: fileName.toLowerCase().endsWith('.tlog') ? 'TLOG' : 'BIN',
      metrics: {
        voltage_pre_takeoff: 24.82,
        voltage_post_landing: 21.45,
        time_on_air_sec: 1840,
        total_distance_m: 24350.5,
        max_range_m: 6820.2,
        power_consumed_mah: 11420,
        max_altitude_m: 124.6,
        avg_speed_ms: 14.8,
        max_speed_ms: 21.3,
        rssi_min: -88,
        lq_min: 85,
      },
      warnings: fileName.toLowerCase().endsWith('.tlog')
        ? ['Telemetry log (.tlog) may contain RF packet-loss gaps; verify metrics against DataFlash (.bin) or charger readings.']
        : ['Power module current reading detected; verify mAh against charger recharge if uncalibrated.'],
    }));

  const app = createApp({
    db,
    jwtAccessSecret: 'test-access-secret-key-32-chars-min',
    cookieSecure: false,
    corsOrigin: 'http://localhost:5173',
    storage,
    tempUploadDir: join(workDir, 'uploads'),
    logParser: defaultParser,
  });
  return { app, db, client, storage };
}

export function extractCookie(res: Response): string {
  const raw = res.headers.get('set-cookie') ?? '';
  return raw.split(';')[0] ?? '';
}

export async function loginAsLeader(app: ReturnType<typeof createApp>): Promise<string> {
  const res = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'leader', password: 'Password123!' }),
  });
  const body = (await res.json()) as { accessToken: string };
  return body.accessToken;
}

export async function registerMember(
  app: ReturnType<typeof createApp>,
  leaderToken: string,
  overrides: { nrp?: string; username?: string; fullName?: string } = {},
) {
  const invRes = await app.request('/api/v1/invites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
    body: JSON.stringify({ expiresInHours: 24, maxUses: 1 }),
  });
  const { invite } = (await invRes.json()) as { invite: { token: string } };

  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: invite.token,
      fullName: overrides.fullName ?? 'Member Test',
      username: overrides.username ?? 'member.test',
      nrp: overrides.nrp ?? '2123600099',
      studyProgram: 'STr Teknik Elektronika',
      batchYear: 2025,
      password: 'MemberPassword1!',
    }),
  });
  const body = (await regRes.json()) as { accessToken: string; user: { id: string; role: string; divisionId: string | null } };
  return body;
}

/** A finished checklist: the API refuses a pre-flight without one. */
export const CHECKED = [{ label: 'Checklist uji', checked: true }];

/** The seed ships no airframe or battery, so flight tests bring their own. */
export async function addFleet(db: AppDatabase, divisionCode = 'FW') {
  const [division] = await db.select().from(schema.divisions).where(eq(schema.divisions.code, divisionCode));
  const [airframe] = await db
    .insert(schema.airframes)
    .values({ regCode: `TEST-${divisionCode}`, name: 'Test Airframe', divisionId: division!.id })
    .returning();
  const [battery] = await db
    .insert(schema.batteries)
    .values({ packCode: `TEST-BAT-${divisionCode}`, chemistry: 'LI_ION', cellConfig: '6S4P', ratedCapacityMah: 16000 })
    .returning();
  return { divisionId: division!.id, airframeId: airframe!.id, batteryId: battery!.id };
}
