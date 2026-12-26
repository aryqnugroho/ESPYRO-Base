import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { asc, isNull } from 'drizzle-orm';
import type { AppDatabase } from './client.js';
import * as s from './schema.js';

// Same relative path from src/db (tsx) and dist/db (built image).
export const snapshotFile =
  process.env.SEED_SNAPSHOT_FILE ?? fileURLToPath(new URL('../../seed-assets/master-data.json', import.meta.url));

// Team setup only: no accounts, notes or flights. Order matters for foreign keys.
const tables = {
  divisions: s.divisions,
  subteams: s.subteams,
  tags: s.tags,
  motors: s.motors,
  propellers: s.propellers,
  airframes: s.airframes,
  batteries: s.batteries,
  preflightChecklistTemplates: s.preflightChecklistTemplates,
  noteTemplates: s.noteTemplates,
  referenceCategories: s.referenceCategories,
  references: s.references,
} as const;

export async function exportSnapshot(db: AppDatabase, file: string) {
  const data: Record<string, unknown[]> = {};
  for (const [key, table] of Object.entries(tables)) {
    const where = 'archivedAt' in table ? isNull(table.archivedAt) : undefined;
    data[key] = await db.select().from(table as typeof s.motors).where(where).orderBy(asc(table.id));
  }
  const json = `${JSON.stringify(data, null, 2)}\n`;
  if (!existsSync(file) || readFileSync(file, 'utf-8') !== json) writeFileSync(file, json);
}

/** For an empty database only. Accounts are not exported, so every `createdBy` becomes the Leader. */
export async function importSnapshot(db: AppDatabase, file: string, leaderId: string) {
  if (!existsSync(file)) return;
  const data = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, Record<string, unknown>[]>;
  await db.transaction(async (tx) => {
    for (const [key, table] of Object.entries(tables)) {
      const rows = (data[key] ?? []).map((row) => {
        const out = { ...row };
        for (const [col, value] of Object.entries(out)) {
          if (col.endsWith('At') && typeof value === 'string') out[col] = new Date(value);
        }
        if ('createdBy' in out) out.createdBy = leaderId;
        return out;
      });
      if (rows.length) await tx.insert(table as typeof s.motors).values(rows as (typeof s.motors.$inferInsert)[]);
    }
  });
}
