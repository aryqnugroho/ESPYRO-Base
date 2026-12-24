import { eq } from 'drizzle-orm';
import { hashPassword } from '../lib/crypto.js';
import { createStorageFromEnv, type ObjectStorage } from '../services/storage.js';
import { createDb, type AppDatabase } from './client.js';
import {
  airframes,
  batteries,
  divisions,
  motors,
  noteTemplates,
  preflightChecklistTemplates,
  propellers,
  referenceCategories,
  references,
  subteams,
  tags,
  users,
} from './schema.js';
import { seedKnowledgeNotes } from './seedNotes.js';

export interface SeedOptions {
  leaderUsername?: string;
  leaderEmail?: string | null;
  leaderPassword?: string;
}

export async function seedDatabase(db: AppDatabase, storage: ObjectStorage, opts: SeedOptions = {}) {
  const leaderUsername = (opts.leaderUsername ?? process.env.SEED_LEADER_USERNAME ?? 'leader').toLowerCase();
  const leaderEmail = opts.leaderEmail ?? process.env.SEED_LEADER_EMAIL ?? null;
  const leaderPassword = opts.leaderPassword ?? process.env.SEED_LEADER_PASSWORD ?? 'EspyroLeader2026!';

  // Divisions
  const divRows = [
    { name: 'Fixed Wing', code: 'FW', sortOrder: 1 },
    { name: 'LELA', code: 'LELA', sortOrder: 2 },
  ];
  for (const row of divRows) {
    await db.insert(divisions).values(row).onConflictDoNothing({ target: divisions.code });
  }
  const allDivs = await db.select().from(divisions);
  const divByCode = new Map(allDivs.map((d) => [d.code, d]));
  const lela = divByCode.get('LELA')!;
  const fw = divByCode.get('FW')!;

  // Subteams
  const subteamNames = ['Mechanical', 'Electrical', 'Programming', 'Official'];
  for (const [idx, name] of subteamNames.entries()) {
    await db.insert(subteams).values({ name, sortOrder: idx + 1 }).onConflictDoNothing({ target: subteams.name });
  }

  // Tags
  const tagRows = [
    { name: 'KRTI 2026', category: 'SEASON' },
    { name: 'Autopilot', category: 'TOPIC' },
    { name: 'Tuning', category: 'TOPIC' },
  ];
  for (const row of tagRows) {
    await db.insert(tags).values(row).onConflictDoNothing({ target: tags.name });
  }

  // Default Leader account (synthetic seed — change password after first login)
  const existingLeader = await db.select().from(users).where(eq(users.username, leaderUsername)).limit(1);
  let leader = existingLeader[0];
  if (!leader) {
    const [inserted] = await db
      .insert(users)
      .values({
        username: leaderUsername,
        email: leaderEmail ? leaderEmail.toLowerCase() : null,
        passwordHash: hashPassword(leaderPassword),
        fullName: 'ESPYRO Leader (Seed)',
        nrp: '0000000001',
        className: '4 D4 TE A',
        batchYear: 2023,
        divisionId: lela.id,
        role: 'LEADER',
      })
      .returning();
    leader = inserted!;
  }

  // Motors & Propellers (synthetic demo catalog)
  await db
    .insert(motors)
    .values([
      { name: 'SunnySky X2820 800KV', specsJson: { kv: 800, maxPowerW: 900, weightG: 140 } },
      { name: 'T-Motor AT3520 550KV', specsJson: { kv: 550, maxPowerW: 1100, weightG: 218 } },
    ])
    .onConflictDoNothing({ target: motors.name });
  await db
    .insert(propellers)
    .values([
      { name: 'APC 13x6.5E', specsJson: { diameterIn: 13, pitchIn: 6.5, blades: 2 } },
      { name: 'APC 15x8E', specsJson: { diameterIn: 15, pitchIn: 8, blades: 2 } },
    ])
    .onConflictDoNothing({ target: propellers.name });

  const allMotors = await db.select().from(motors);
  const allProps = await db.select().from(propellers);
  const motorByName = new Map(allMotors.map((m) => [m.name, m]));
  const propByName = new Map(allProps.map((p) => [p.name, p]));

  // Airframes (synthetic demo catalog)
  await db
    .insert(airframes)
    .values([
      {
        regCode: 'ESP-LL-26',
        name: 'ESPYRO LELA Trainer (Demo)',
        divisionId: lela.id,
        defaultMotorId: motorByName.get('T-Motor AT3520 550KV')?.id ?? null,
        defaultPropellerId: propByName.get('APC 15x8E')?.id ?? null,
        status: 'OPERATIONAL',
        specsJson: { wingspanM: 2.4, targetEnduranceMin: 60 },
      },
      {
        regCode: 'ESP-FW-26',
        name: 'ESPYRO Fixed Wing (Demo)',
        divisionId: fw.id,
        defaultMotorId: motorByName.get('SunnySky X2820 800KV')?.id ?? null,
        defaultPropellerId: propByName.get('APC 13x6.5E')?.id ?? null,
        status: 'OPERATIONAL',
        specsJson: { wingspanM: 1.8, payloadBay: true },
      },
    ])
    .onConflictDoNothing({ target: airframes.regCode });

  // Batteries (synthetic demo packs)
  await db
    .insert(batteries)
    .values([
      {
        packCode: 'LIION-LELA-01',
        chemistry: 'LI_ION',
        cellConfig: '6S4P',
        ratedCapacityMah: 16000,
        purchaseDate: '2026-09-01',
        chargeState: 'STORAGE',
        healthStatus: 'HEALTHY',
        notes: 'Demo pack — ganti atau arsipkan saat data baterai asli diinput.',
      },
      {
        packCode: 'LIPO-FW-01',
        chemistry: 'LI_PO',
        cellConfig: '4S1P',
        ratedCapacityMah: 5200,
        purchaseDate: '2026-10-01',
        chargeState: 'NEEDS_CHARGE',
        healthStatus: 'HEALTHY',
        notes: 'Demo pack — ganti atau arsipkan saat data baterai asli diinput.',
      },
    ])
    .onConflictDoNothing({ target: batteries.packCode });

  // Pre-flight checklists (only seed when table is empty so Leader edits survive re-seed)
  const existingChecks = await db.select().from(preflightChecklistTemplates).limit(1);
  if (existingChecks.length === 0) {
    await db.insert(preflightChecklistTemplates).values([
      { divisionId: null, label: 'Kunci spar sayap, kontrol permukaan, dan clevis aman', sortOrder: 1 },
      { divisionId: null, label: 'Telemetri GCS terhubung, 3D GPS fix & RSSI/LQ normal', sortOrder: 2 },
      { divisionId: null, label: 'Cek arah deflect aileron/elevator/rudder (FBWA test)', sortOrder: 3 },
      { divisionId: lela.id, label: 'Pitot tube terbuka & kalibrasi airspeed sensor diverifikasi', sortOrder: 4 },
      { divisionId: fw.id, label: 'Mekanisme payload dropping dicoba manual & terkunci rapat', sortOrder: 4 },
    ]);
  }

  // Note templates
  await db
    .insert(noteTemplates)
    .values([
      {
        name: 'Experiment Log',
        description: 'Dokumentasi eksperimen R&D lengkap dengan hipotesis, metode uji, hasil, dan kesimpulan.',
        contentJson: [
          { type: 'heading', content: 'Tujuan & Hipotesis' },
          { type: 'paragraph', content: 'Jelaskan masalah teknis dan target pengukuran.' },
          { type: 'heading', content: 'Konfigurasi & Metode Uji' },
          { type: 'paragraph', content: 'Airframe, baterai, sensor, dan parameter yang diuji.' },
          { type: 'heading', content: 'Hasil & Analisis' },
          { type: 'paragraph', content: 'Catat angka terukur, anomali, atau tautan Flight Log.' },
          { type: 'heading', content: 'Kesimpulan & Tindak Lanjut' },
          { type: 'paragraph', content: 'Rekomendasi langkah berikutnya.' },
        ],
        createdBy: leader.id,
      },
      {
        name: 'Hardware Wiring & Spec',
        description: 'Spesifikasi konektor, pinout flight controller, BEC, dan distribusi daya.',
        contentJson: [
          { type: 'heading', content: 'Ringkasan Komponen' },
          { type: 'paragraph', content: 'Cantumkan spesifikasi tegangan, arus maksimum, dan berat.' },
          { type: 'heading', content: 'Pinout & Skema Kabel' },
          { type: 'paragraph', content: 'Tempel diagram wiring dengan Ctrl+V.' },
        ],
        createdBy: leader.id,
      },
      {
        name: 'ArduPilot Tuning Note',
        description: 'Catatan parameter ArduPlane/PID, hasil AUTOTUNE, dan perbandingan log.',
        contentJson: [
          { type: 'heading', content: 'Parameter Awal vs Akhir' },
          { type: 'paragraph', content: 'Lampirkan file .param dan ringkas nilai yang berubah.' },
          { type: 'heading', content: 'Evaluasi Respons Terbang' },
          { type: 'paragraph', content: 'Ringkas pitch/roll oscillation, airspeed tracking, dan konsumsi mAh.' },
        ],
        createdBy: leader.id,
      },
    ])
    .onConflictDoNothing({ target: noteTemplates.name });

  // Curated Reference categories + initial official ArduPilot docs links
  await db
    .insert(referenceCategories)
    .values([
      { name: 'ArduPlane Setup', description: 'Panduan resmi konfigurasi, tuning, dan analisis log ArduPilot.', sortOrder: 1 },
      { name: 'ExpressLRS & RF Link', description: 'Konfigurasi RC link, telemetri, dan optimasi jarak jauh.', sortOrder: 2 },
    ])
    .onConflictDoNothing({ target: referenceCategories.name });

  const allRefCats = await db.select().from(referenceCategories);
  const existingRefs = await db.select().from(references).limit(1);
  if (existingRefs.length === 0) {
    const arduCat = allRefCats.find((c) => c.name === 'ArduPlane Setup');
    const rfCat = allRefCats.find((c) => c.name === 'ExpressLRS & RF Link');
    if (arduCat) {
      await db.insert(references).values({
        categoryId: arduCat.id,
        divisionId: null,
        title: 'ArduPlane First Time Setup',
        externalUrl: 'https://ardupilot.org/plane/docs/arduplane-setup.html',
        sourceName: 'ArduPilot Docs',
        internalNotes: 'Pastikan kalibrasi akselerometer dan airspeed dilakukan ulang setelah perubahan posisi mounting flight controller.',
        sortOrder: 1,
        createdBy: leader.id,
      });
    }
    if (rfCat) {
      await db.insert(references).values({
        categoryId: rfCat.id,
        divisionId: null,
        title: 'ExpressLRS Quick Start',
        externalUrl: 'https://www.expresslrs.org/quick-start/getting-started/',
        sourceName: 'ExpressLRS Docs',
        internalNotes: 'Catat versi firmware TX/RX dan binding phrase di Hardware Wiring note sebelum uji jarak.',
        sortOrder: 1,
        createdBy: leader.id,
      });
    }
  }

  await seedKnowledgeNotes(db, storage, leader.id);

  return { leaderUsername, leaderEmail, leaderId: leader.id };
}

// Run as CLI script via `tsx src/db/seed.ts`
const isMain = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isMain) {
  try {
    process.loadEnvFile?.();
  } catch {
    // Ignore when .env does not exist and env vars are injected externally.
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is required to run seed.');
    process.exit(1);
  }
  const { db, pool } = createDb(url);
  seedDatabase(db, createStorageFromEnv())
    .then((res) => {
      console.log(`Seed complete. Leader account: ${res.leaderUsername}`);
      return pool.end();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}
