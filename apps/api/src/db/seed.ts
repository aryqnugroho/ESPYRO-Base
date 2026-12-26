import { eq, inArray, or } from 'drizzle-orm';
import type { StudyProgram } from '@espyro/shared';
import { hashPassword } from '../lib/crypto.js';
import { createStorageFromEnv, type ObjectStorage } from '../services/storage.js';
import { createDb, type AppDatabase } from './client.js';
import {
  divisions,
  noteTemplates,
  preflightChecklistTemplates,
  referenceCategories,
  references,
  refreshTokens,
  subteams,
  tags,
  users,
} from './schema.js';
import { seedKnowledgeNotes } from './seedNotes.js';
import { importSnapshot, snapshotFile } from './snapshot.js';

export interface SeedOptions {
  leaderUsername?: string;
  leaderEmail?: string | null;
  leaderPassword?: string;
  /** Team setup saved by dev:local, loaded into an empty database. Tests leave it out. */
  snapshot?: string;
}

const LEADER_PROFILE = {
  fullName: 'Arya Pradhana Nugroho',
  nrp: '2223600011',
  studyProgram: 'STr Teknik Telekomunikasi' satisfies StudyProgram,
  batchYear: 2023,
};
// The account older seeds created before the real leader was known.
const PLACEHOLDER_NRP = '0000000001';

export async function seedDatabase(db: AppDatabase, storage: ObjectStorage, opts: SeedOptions = {}) {
  const leaderUsername = (opts.leaderUsername ?? process.env.SEED_LEADER_USERNAME ?? 'aryanugroho').toLowerCase();
  const leaderEmail = opts.leaderEmail ?? process.env.SEED_LEADER_EMAIL ?? null;
  const leaderPassword = opts.leaderPassword ?? process.env.SEED_LEADER_PASSWORD ?? '12345678';

  const isEmpty = (await db.select().from(divisions).limit(1)).length === 0;

  // Leader account. An existing account is never overwritten, so a changed password survives a re-seed.
  const candidates = await db
    .select()
    .from(users)
    .where(
      or(
        eq(users.username, leaderUsername),
        inArray(users.nrp, [LEADER_PROFILE.nrp, PLACEHOLDER_NRP]),
        eq(users.role, 'LEADER'),
      ),
    );
  let leader =
    candidates.find((u) => u.username === leaderUsername || u.nrp === LEADER_PROFILE.nrp) ??
    candidates.find((u) => u.nrp === PLACEHOLDER_NRP) ??
    candidates[0];
  if (!leader || leader.nrp === PLACEHOLDER_NRP) {
    const account = {
      ...LEADER_PROFILE,
      username: leaderUsername,
      email: leaderEmail ? leaderEmail.toLowerCase() : null,
      passwordHash: await hashPassword(leaderPassword),
    };
    if (leader) {
      // Same row and id: every note, flight and review of the old placeholder becomes the real leader's.
      const { id } = leader;
      [leader] = await db.update(users).set({ ...account, updatedAt: new Date() }).where(eq(users.id, id)).returning();
      await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, id));
    } else {
      [leader] = await db.insert(users).values({ ...account, role: 'LEADER' }).returning();
    }
  }
  const leaderId = leader!.id;

  // Before the defaults below, which then skip whatever the snapshot already brought.
  if (isEmpty && opts.snapshot) await importSnapshot(db, opts.snapshot, leaderId);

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
        createdBy: leaderId,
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
        createdBy: leaderId,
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
        createdBy: leaderId,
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
        createdBy: leaderId,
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
        createdBy: leaderId,
      });
    }
  }

  await seedKnowledgeNotes(db, storage, leaderId);

  return { leaderUsername: leader!.username, leaderId };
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
  seedDatabase(db, createStorageFromEnv(), { snapshot: snapshotFile })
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
