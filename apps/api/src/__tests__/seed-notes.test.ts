import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { noteAttachments, researchNotes } from '../db/schema.js';
import { seedDatabase } from '../db/seed.js';
import { seedNotes } from '../db/seedNotesContent.js';
import { createTestApp, loginAsLeader, registerMember } from './testHelper.js';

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
    expect(urls.size).toBe(readdirSync(join(process.cwd(), 'seed-assets')).length);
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
    const files = readdirSync(join(process.cwd(), 'drizzle')).filter((f) => f.endsWith('.sql')).sort();
    for (const f of files.filter((f) => f < '0002')) await runMigration(client, f);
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
