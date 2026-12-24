/**
 * Local UI/UX preview API server backed by persistent PGlite (no Docker/PostgreSQL needed).
 * Lives outside src/ so production builds never depend on @electric-sql/pglite.
 */
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import { createApp } from '../src/app.js';
import type { AppDatabase } from '../src/db/client.js';
import * as schema from '../src/db/schema.js';
import { seedDatabase } from '../src/db/seed.js';
import { createSubprocessLogParser } from '../src/services/logParserRunner.js';
import { createLocalDiskStorage } from '../src/services/storage.js';

try {
  process.loadEnvFile?.(resolve('../../.env'));
} catch {
  // Optional in local preview mode.
}

const dataDir = resolve(process.env.PGLITE_DATA_DIR ?? './tmp/pglite');
const storageDir = resolve('./tmp/local-storage');
const tempUploadDir = resolve('./tmp/uploads');
const port = Number(process.env.PORT ?? 3001);
const leaderUsername = process.env.SEED_LEADER_USERNAME ?? 'leader';
const leaderPassword = process.env.SEED_LEADER_PASSWORD ?? 'EspyroLeader2026!';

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

async function seedDemoRecordsIfEmpty(db: AppDatabase, leaderId: string) {
  const existingFlights = await db.select({ id: schema.flightLogs.id }).from(schema.flightLogs).limit(1);
  const existingNotes = await db.select({ id: schema.researchNotes.id }).from(schema.researchNotes).limit(1);
  if (existingFlights.length > 0 || existingNotes.length > 0) return;

  const divs = await db.select().from(schema.divisions);
  const subs = await db.select().from(schema.subteams);
  const afs = await db.select().from(schema.airframes);
  const bats = await db.select().from(schema.batteries);
  const lela = divs.find((d) => d.code === 'LELA') ?? divs[0]!;
  const fw = divs.find((d) => d.code === 'FW') ?? divs[0]!;
  const elec = subs.find((s) => s.name === 'Electrical') ?? subs[0]!;
  const tele = subs.find((s) => s.name === 'Telemetry') ?? subs[0]!;
  const afLela = afs.find((a) => a.regCode === 'ESP-LL-26') ?? afs[0]!;
  const afFw = afs.find((a) => a.regCode === 'ESP-FW-26') ?? afs[0]!;
  const batLela = bats.find((b) => b.packCode === 'LIION-LELA-01') ?? bats[0]!;
  const batFw = bats.find((b) => b.packCode === 'LIPO-FW-01') ?? bats[0]!;

  const now = Date.now();
  await db
    .update(schema.batteries)
    .set({
      totalCycles: 14,
      chargeState: 'CHARGED',
      lastIrMohmJson: [4.2, 4.4, 4.3, 4.5, 4.1, 4.3],
      lastStateChangedAt: new Date(now - 84 * 3600 * 1000),
    })
    .where(eq(schema.batteries.id, batLela.id));

  await db
    .update(schema.batteries)
    .set({
      totalCycles: 8,
      chargeState: 'NEEDS_CHARGE',
      healthStatus: 'NEEDS_CHECK',
      lastIrMohmJson: [6.8, 7.1, 6.9, 7.4],
    })
    .where(eq(schema.batteries.id, batFw.id));

  await db.insert(schema.batteryLogs).values([
    {
      batteryId: batLela.id,
      loggedBy: leaderId,
      actionType: 'STORAGE_CHARGE',
      cycleIncrement: 0,
      voltageEnd: '22.80',
      irMohmJson: [4.1, 4.2, 4.1, 4.3, 4.0, 4.2],
      notes: 'Demo: storage sebelum uji endurance.',
      createdAt: new Date(now - 9 * 24 * 3600 * 1000),
    },
    {
      batteryId: batLela.id,
      loggedBy: leaderId,
      actionType: 'CHARGE_FULL',
      cycleIncrement: 0,
      voltageEnd: '25.12',
      rechargedMah: 8450,
      irMohmJson: [4.2, 4.3, 4.2, 4.4, 4.1, 4.3],
      notes: 'Demo: charge penuh H-4.',
      createdAt: new Date(now - 4 * 24 * 3600 * 1000),
    },
  ]);

  const [completedFlight] = await db
    .insert(schema.flightLogs)
    .values({
      flightCode: 'FL-2026-001',
      status: 'COMPLETED',
      divisionId: lela.id,
      airframeId: afLela.id,
      batteryId: batLela.id,
      pilotOrLoggerId: leaderId,
      missionTitle: 'Range & Endurance Baseline (Demo)',
      flightDate: '2026-12-20',
      componentSnapshotJson: {
        airframeRegCode: afLela.regCode,
        airframeName: afLela.name,
        batteryCode: batLela.packCode,
        motorName: 'T-Motor AT3520 550KV',
        propellerName: 'APC 15x8E',
      },
      preflightChecklistJson: [
        { label: 'Kunci spar sayap, kontrol permukaan, dan clevis aman', checked: true },
        { label: 'Telemetri GCS terhubung, 3D GPS fix & RSSI/LQ normal', checked: true },
      ],
      voltagePreTakeoff: '25.10',
      voltagePostLanding: '21.45',
      timeOnAirSec: 1840,
      totalDistanceM: '24350.50',
      maxRangeM: '6820.20',
      powerConsumedMah: 11420,
      maxAltitudeM: '124.60',
      avgSpeedMs: '14.80',
      maxSpeedMs: '21.30',
      rssiMin: '-88',
      lqMin: '85',
      droppingResult: 'TEPAT',
      droppingNotes: 'Demo: deviasi 0.5m dari titik target.',
      dataSource: 'BIN_PARSED',
      manualOverrideFields: ['power_consumed_mah'],
      parserWarningsJson: ['Power module current reading detected; verify mAh against charger recharge if uncalibrated.'],
      flightNotes: 'Cuaca cerah, angin ringan 3 m/s.',
    })
    .returning();

  await db.insert(schema.batteryLogs).values({
    batteryId: batLela.id,
    loggedBy: leaderId,
    actionType: 'FLIGHT_USAGE',
    flightLogId: completedFlight!.id,
    cycleIncrement: 1,
    voltageEnd: '21.45',
    notes: 'FL-2026-001 · Range & Endurance Baseline (Demo)',
    createdAt: new Date(now - 3 * 24 * 3600 * 1000),
  });

  await db.insert(schema.flightLogs).values({
    flightCode: 'FL-2026-002',
    status: 'IN_FLIGHT',
    divisionId: fw.id,
    airframeId: afFw.id,
    batteryId: batFw.id,
    pilotOrLoggerId: leaderId,
    missionTitle: 'Auto-Tune & Dropping Check (Demo)',
    flightDate: '2026-12-24',
    componentSnapshotJson: {
      airframeRegCode: afFw.regCode,
      airframeName: afFw.name,
      batteryCode: batFw.packCode,
      motorName: 'SunnySky X2820 800KV',
      propellerName: 'APC 13x6.5E',
    },
    preflightChecklistJson: [
      { label: 'Mekanisme payload dropping dicoba manual & terkunci rapat', checked: true },
    ],
    voltagePreTakeoff: '16.72',
    flightNotes: 'Sesi demo aktif siap diselesaikan.',
  });

  await db.insert(schema.researchNotes).values([
    {
      title: 'ArduPlane Auto-Tune & Airspeed Calibration (Demo)',
      slug: 'arduplane-auto-tune-demo',
      contentJson: [
        { type: 'heading', content: 'Ringkasan' },
        { type: 'paragraph', content: 'Catatan demo terverifikasi untuk prosedur kalibrasi pitot tube dan tuning PID ESP-LL-26.' },
      ],
      divisionId: lela.id,
      subteamId: tele.id,
      status: 'VERIFIED',
      version: 2,
      authorId: leaderId,
      lastEditedBy: leaderId,
      reviewedBy: leaderId,
      reviewedAt: new Date(),
    },
    {
      title: 'Wiring Power Distribution 6S4P Li-Ion (Demo)',
      slug: 'wiring-pdb-6s4p-demo',
      contentJson: [
        { type: 'heading', content: 'Konfigurasi Konektor' },
        { type: 'paragraph', content: 'Gunakan XT90 anti-spark untuk jalur utama dan balansir JST-XH 7-pin.' },
      ],
      divisionId: lela.id,
      subteamId: elec.id,
      status: 'NEEDS_REVIEW',
      version: 2,
      authorId: leaderId,
      lastEditedBy: leaderId,
      leaderReviewNote: 'Lampirkan foto crimping konektor & nilai sekring utama.',
    },
    {
      title: 'Hipotesis Drag Pod Payload Fixed Wing (Demo)',
      slug: 'hipotesis-drag-pod-demo',
      contentJson: [
        { type: 'paragraph', content: 'Draft awal perbandingan konsumsi mAh sebelum dan sesudah fairing payload.' },
      ],
      divisionId: fw.id,
      subteamId: elec.id,
      status: 'DRAFT',
      version: 1,
      authorId: leaderId,
      lastEditedBy: leaderId,
    },
  ]);
  console.log('[dev:local] Seeded demo operational records (delete apps/api/tmp/pglite to reset).');
}

async function main() {
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(storageDir, { recursive: true });
  mkdirSync(tempUploadDir, { recursive: true });

  const client = new PGlite(dataDir);
  await applyMigrations(client);

  const db = drizzle(client, { schema }) as unknown as AppDatabase;
  const { leaderId, leaderUsername: activeUsername } = await seedDatabase(db, { leaderUsername, leaderPassword });
  await seedDemoRecordsIfEmpty(db, leaderId);

  const app = createApp({
    db,
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? 'local-preview-access-secret-32-chars',
    cookieSecure: false,
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    storage: createLocalDiskStorage(storageDir),
    tempUploadDir,
    logParser: createSubprocessLogParser({
      pythonBin: process.env.PYTHON_BIN ?? 'python',
      scriptPath: resolve(process.env.LOG_PARSER_SCRIPT ?? '../../services/log-parser/parse_log.py'),
    }),
  });

  const server = serve({ fetch: app.fetch, port }, (info) => {
    console.log('');
    console.log(`ESPYRO Base LOCAL PREVIEW API (PGlite) listening on http://localhost:${info.port}`);
    console.log(`Data persisted at : ${dataDir}`);
    console.log(`Default Leader    : ${activeUsername} / ${leaderPassword}`);
    console.log('Reset demo data   : stop server, delete apps/api/tmp/pglite, run again.');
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
