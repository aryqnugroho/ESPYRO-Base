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
import { exportSnapshot } from '../db/snapshot.js';
import { createLocalDiskStorage } from '../services/storage.js';
import { addFleet, createTestApp, loginAsLeader } from './testHelper.js';

const { airframes, batteries, motors, propellers } = schema;

async function emptyDb() {
  const client = new PGlite();
  const dir = join(process.cwd(), 'drizzle');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    for (const stmt of readFileSync(join(dir, file), 'utf-8').split('--> statement-breakpoint')) {
      if (stmt.trim()) await client.exec(stmt);
    }
  }
  return drizzle(client, { schema }) as unknown as AppDatabase;
}

describe('Team setup', () => {
  it('moves to an empty database through the seed file', async () => {
    const { db } = await createTestApp();
    const fleet = await addFleet(db);
    const [motor] = await db.insert(motors).values({ name: 'Motor A', specsJson: { kv: 480 } }).returning();
    await db.update(airframes).set({ defaultMotorId: motor!.id }).where(eq(airframes.id, fleet.airframeId));
    const work = mkdtempSync(join(tmpdir(), 'espyro-snap-'));
    const file = join(work, 'master-data.json');
    await exportSnapshot(db, file);

    const next = await emptyDb();
    const storage = createLocalDiskStorage(join(work, 'storage'));
    await seedDatabase(next, storage, { snapshot: file });
    await seedDatabase(next, storage, { snapshot: file });

    const [airframe] = await next.select().from(airframes);
    expect(airframe).toMatchObject({ id: fleet.airframeId, defaultMotorId: motor!.id });
    expect(await next.select().from(batteries)).toHaveLength(1);
    const again = join(work, 'again.json');
    await exportSnapshot(next, again);
    const count = (path: string) => Object.values(JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown[]>).map((r) => r.length);
    expect(count(again)).toEqual(count(file));
  });

  it('deletes a motor and propeller held only by an archived airframe, not by a live one', async () => {
    const { app, db } = await createTestApp();
    const { airframeId } = await addFleet(db);
    const [motor] = await db.insert(motors).values({ name: 'Motor B' }).returning();
    const [prop] = await db.insert(propellers).values({ name: 'Prop B' }).returning();
    await db.update(airframes).set({ defaultMotorId: motor!.id, defaultPropellerId: prop!.id }).where(eq(airframes.id, airframeId));
    const init = { method: 'DELETE', headers: { Authorization: `Bearer ${await loginAsLeader(app)}` } };
    const remove = async (path: string) => (await app.request(`/api/v1/settings/${path}`, init)).status;

    expect(await remove(`motors/${motor!.id}`)).toBe(409);
    await db.update(airframes).set({ archivedAt: new Date() }).where(eq(airframes.id, airframeId));
    expect(await remove(`motors/${motor!.id}`)).toBe(200);
    expect(await remove(`propellers/${prop!.id}`)).toBe(200);
  });
});
