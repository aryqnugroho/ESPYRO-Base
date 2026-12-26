import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { describe, expect, it } from 'vitest';
import type { AppDatabase } from '../db/client.js';
import * as schema from '../db/schema.js';
import { seedDatabase } from '../db/seed.js';
import { seedNotes } from '../db/seedNotesContent.js';
import { createLocalDiskStorage } from '../services/storage.js';
import { verifyPassword } from '../lib/crypto.js';
import { createTestApp, loginAsLeader, registerMember } from './testHelper.js';

const { noteAttachments, researchNotes, users } = schema;
const migrationFiles = readdirSync(join(process.cwd(), 'drizzle')).filter((f) => f.endsWith('.sql')).sort();
const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

async function runMigration(client: PGlite, file: string) {
  for (const stmt of readFileSync(join(process.cwd(), 'drizzle', file), 'utf-8').split('--> statement-breakpoint')) {
    if (stmt.trim()) await client.exec(stmt);
  }
}

describe('Knowledge seed', () => {
  it('lets a member of one division read every seeded note, image and attachment, and rejects anonymous reads', async () => {
    const { app } = await createTestApp();
    const { accessToken } = await registerMember(app, await loginAsLeader(app));

    const list = (await (await app.request('/api/v1/notes', auth(accessToken))).json()) as {
      items: { id: string; divisionName: string; status: string; leaderReviewNote: string | null }[];
    };
    expect(list.items).toHaveLength(seedNotes.length);
    expect(new Set(list.items.map((n) => n.divisionName))).toEqual(new Set(['LELA', 'Fixed Wing']));

    const urls = new Set<string>();
    for (const item of list.items) {
      expect(item.status).toBe(item.leaderReviewNote ? 'NEEDS_REVIEW' : 'IN_PROGRESS');
      const detail = (await (await app.request(`/api/v1/notes/${item.id}`, auth(accessToken))).json()) as {
        note: { contentJson: { type: string; props?: { url?: string } }[] };
        attachments: { url: string }[];
      };
      detail.note.contentJson.filter((b) => b.type === 'image').forEach((b) => urls.add(b.props!.url!));
      detail.attachments.forEach((a) => urls.add(a.url));
    }
    // master-data.json is the team setup dev:local saves next to the note assets.
    const assets = readdirSync(join(process.cwd(), 'seed-assets')).filter((f) => !f.endsWith('.json'));
    expect(urls.size).toBe(assets.length);
    for (const url of urls) {
      const res = await app.request(url, auth(accessToken));
      expect(res.status, url).toBe(200);
      expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000);
      expect((await app.request(url)).status).toBe(401);
    }
  });

  it('re-seeds without duplicates, keeping edited and archived notes as the team left them', async () => {
    const { db, storage } = await createTestApp();
    const [edited, archived] = seedNotes;
    await db.update(researchNotes).set({ title: 'Disunting tim' }).where(eq(researchNotes.clientUuid, edited!.clientUuid));
    await db.update(researchNotes).set({ archivedAt: new Date() }).where(eq(researchNotes.clientUuid, archived!.clientUuid));

    await seedDatabase(db, storage, { leaderUsername: 'leader', leaderPassword: 'Password123!' });

    const rows = await db.select().from(researchNotes);
    expect(rows).toHaveLength(seedNotes.length);
    expect(rows.find((r) => r.clientUuid === edited!.clientUuid)!.title).toBe('Disunting tim');
    expect(rows.find((r) => r.clientUuid === archived!.clientUuid)!.archivedAt).not.toBeNull();
    expect(await db.select().from(noteAttachments)).toHaveLength(2);
  });

  it('holds no email, phone number or student number from the source proposals', () => {
    const text = JSON.stringify(seedNotes.map(({ clientUuid: _id, ...rest }) => rest));
    expect(text).not.toMatch(/[\w.]+@[\w.]+\.\w+/);
    expect(text).not.toMatch(/(\+62|\b08\d)[\d\s-]{7,}/);
    expect(text).not.toMatch(/\b\d{10,}\b/);
    expect(text).not.toContain('—');
  });
});

describe('Migration 0002: sub-teams and General division', () => {
  it('moves old records without losing any', async () => {
    const client = new PGlite();
    for (const f of migrationFiles.filter((f) => f < '0002')) await runMigration(client, f);
    await client.exec(`
      INSERT INTO divisions (name, code) VALUES ('Fixed Wing','FW'), ('LELA','LELA'), ('General','GEN');
      INSERT INTO subteams (name, sort_order) VALUES ('Mechanical',1), ('Electrical',2), ('GCS',3), ('Telemetry',4), ('Computer Vision',5);
      INSERT INTO users (username, password_hash, full_name, nrp, class_name, batch_year, division_id)
        SELECT 'lama', 'x', 'Anggota Lama', '1', 'A', 2024, id FROM divisions WHERE code = 'GEN';
      INSERT INTO research_notes (title, slug, division_id, subteam_id, author_id, last_edited_by)
        SELECT s.name, s.name, d.id, s.id, u.id, u.id FROM subteams s, divisions d, users u WHERE d.code = 'GEN';
    `);

    await runMigration(client, '0002_merge_subteams_and_general.sql');

    const names = await client.query<{ name: string }>('SELECT name FROM subteams ORDER BY sort_order');
    expect(names.rows.map((r) => r.name)).toEqual(['Mechanical', 'Electrical', 'Programming']);
    const notes = await client.query<{ title: string; sub: string; code: string }>(
      'SELECT n.title, s.name AS sub, d.code FROM research_notes n JOIN subteams s ON s.id = n.subteam_id JOIN divisions d ON d.id = n.division_id',
    );
    expect(notes.rows).toHaveLength(5);
    expect(notes.rows.every((n) => n.code === 'LELA')).toBe(true);
    for (const old of ['GCS', 'Telemetry', 'Computer Vision']) {
      expect(notes.rows.find((n) => n.title === old)!.sub).toBe('Programming');
    }
    const divs = await client.query<{ code: string }>('SELECT code FROM divisions ORDER BY code');
    expect(divs.rows.map((d) => d.code)).toEqual(['FW', 'LELA']);
  });
});

describe('Migration 0003 and the real Leader account', () => {
  it('lists every migration file in the journal, because production migrates from the journal', () => {
    const journal = JSON.parse(readFileSync(join(process.cwd(), 'drizzle/meta/_journal.json'), 'utf-8')) as {
      entries: { tag: string; when: number }[];
    };
    expect(journal.entries.map((e) => `${e.tag}.sql`)).toEqual(migrationFiles);
    const times = journal.entries.map((e) => e.when);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('turns an old demo database into the real one without losing real records', async () => {
    const client = new PGlite();
    for (const f of migrationFiles.filter((f) => f < '0003')) await runMigration(client, f);
    await client.exec(`
      INSERT INTO divisions (name, code) VALUES ('Fixed Wing','FW'), ('LELA','LELA');
      INSERT INTO users (username, password_hash, full_name, nrp, class_name, batch_year, division_id, role)
        SELECT 'leader', 'x', 'ESPYRO Leader (Seed)', '0000000001', '4 D4 TE A', 2023, id, 'LEADER' FROM divisions WHERE code = 'LELA';
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at) SELECT id, 'h', now() + interval '1 day' FROM users;
      INSERT INTO motors (name) VALUES ('SunnySky X2820 800KV'), ('T-Motor AT3520 550KV'), ('Motor Asli');
      INSERT INTO propellers (name) VALUES ('APC 13x6.5E'), ('APC 15x8E');
      INSERT INTO airframes (reg_code, name, division_id, default_motor_id, default_propeller_id)
        SELECT v.code, v.name, d.id, m.id, p.id
        FROM (VALUES ('ESP-LL-26','ESPYRO LELA Trainer (Demo)','LELA','T-Motor AT3520 550KV','APC 15x8E'),
                     ('ESP-FW-26','ESPYRO Fixed Wing (Demo)','FW','SunnySky X2820 800KV','APC 13x6.5E')) v(code,name,div,motor,prop)
        JOIN divisions d ON d.code = v.div JOIN motors m ON m.name = v.motor JOIN propellers p ON p.name = v.prop;
      INSERT INTO batteries (pack_code, chemistry, cell_config, rated_capacity_mah, notes) VALUES
        ('LIPO-FW-01','LI_PO','4S1P',5200,'Demo pack ganti'), ('LIION-LELA-01','LI_ION','6S4P',16000,'Demo pack ganti'), ('ASLI-01','LI_PO','4S1P',5200,'');
      INSERT INTO flight_logs (flight_code, division_id, airframe_id, battery_id, pilot_or_logger_id, mission_title, flight_date, component_snapshot_json, voltage_pre_takeoff)
        SELECT v.code, a.division_id, a.id, b.id, u.id, v.title, '2026-12-24', '{}', 24
        FROM (VALUES ('FL-2026-001','Baseline (Demo)','ESP-LL-26','LIPO-FW-01'), ('FL-2026-003','Range Test','ESP-FW-26','LIION-LELA-01')) v(code,title,af,bat)
        JOIN airframes a ON a.reg_code = v.af JOIN batteries b ON b.pack_code = v.bat CROSS JOIN users u;
      INSERT INTO battery_logs (battery_id, logged_by, action_type, flight_log_id, notes)
        SELECT f.battery_id, f.pilot_or_logger_id, 'FLIGHT_USAGE', f.id, f.flight_code FROM flight_logs f;
      INSERT INTO battery_logs (battery_id, logged_by, action_type, notes)
        SELECT b.id, u.id, 'CHARGE_FULL', 'Demo: charge' FROM batteries b, users u WHERE b.pack_code = 'LIION-LELA-01';
      INSERT INTO research_notes (title, slug, content_json, division_id, author_id, last_edited_by)
        SELECT v.title, v.title, v.content::jsonb, d.id, u.id, u.id
        FROM (VALUES ('Draft (Demo)','[{"type":"paragraph"}]'), ('Wiring (Demo)','[{"id":"a","type":"paragraph"}]'), ('Catatan asli','[]')) v(title,content)
        JOIN divisions d ON d.code = 'FW' CROSS JOIN users u;
    `);
    const oldId = (await client.query<{ id: string }>('SELECT id FROM users')).rows[0]!.id;

    // The seed always runs after every migration.
    for (const f of migrationFiles.filter((f) => f >= '0003')) await runMigration(client, f);
    const db = drizzle(client, { schema }) as unknown as AppDatabase;
    const storage = createLocalDiskStorage(mkdtempSync(join(tmpdir(), 'espyro-seed-')));
    await seedDatabase(db, storage, { leaderPassword: 'Pertama123' });
    await seedDatabase(db, storage, { leaderPassword: 'Kedua12345' });

    const all = await db.select().from(users);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      id: oldId,
      username: 'aryanugroho',
      studyProgram: 'STr Teknik Telekomunikasi',
      role: 'LEADER',
      divisionId: null,
    });
    expect(await verifyPassword('Pertama123', all[0]!.passwordHash)).toBe(true);
    expect((await db.select().from(schema.refreshTokens))[0]!.revokedAt).not.toBeNull();

    const notes = await db.select().from(researchNotes);
    expect(notes).toHaveLength(seedNotes.length + 2);
    expect(notes.every((n) => n.authorId === oldId)).toBe(true);
    expect(notes.find((n) => n.title === 'Wiring (Demo)')!.archivedAt).not.toBeNull();
    expect(notes.find((n) => n.title === 'Catatan asli')!.archivedAt).toBeNull();

    // The real flight keeps the demo aircraft and pack it used, both archived.
    expect((await db.select().from(schema.flightLogs)).map((f) => f.flightCode)).toEqual(['FL-2026-003']);
    expect(await db.select().from(schema.batteryLogs)).toHaveLength(1);
    const packs = await db.select().from(schema.batteries);
    expect(packs.map((b) => [b.packCode, b.archivedAt !== null]).sort()).toEqual([['ASLI-01', false], ['LIION-LELA-01', true]]);
    const frames = await db.select().from(schema.airframes);
    expect(frames.map((a) => [a.regCode, a.archivedAt !== null])).toEqual([['ESP-FW-26', true]]);
    const motors = await db.select().from(schema.motors);
    expect(motors.map((m) => [m.name, m.isActive]).sort()).toEqual([['Motor Asli', true], ['SunnySky X2820 800KV', false]]);
  });
});
