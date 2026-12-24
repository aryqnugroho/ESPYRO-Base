import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { slugifyTitle } from '@espyro/shared';
import type { ObjectStorage } from '../services/storage.js';
import type { AppDatabase } from './client.js';
import { divisions, noteAttachments, noteTags, researchNotes, subteams, tags } from './schema.js';
import { seedAssetKey, seedNotes } from './seedNotesContent.js';

// Same relative path from src/db (tsx) and dist/db (built image).
const assetUrl = (file: string) => new URL(`../../seed-assets/${file}`, import.meta.url);

const MIME: Record<string, string> = { '.jpg': 'image/jpeg', '.png': 'image/png', '.stl': 'model/stl' };

/**
 * Inserts notes whose client_uuid is absent, so team edits and archived notes survive a re-seed.
 * Files are written every time under fixed keys: re-seeding also repairs an empty object store.
 */
export async function seedKnowledgeNotes(db: AppDatabase, storage: ObjectStorage, leaderId: string) {
  const divByCode = new Map((await db.select().from(divisions)).map((d) => [d.code, d.id]));
  const subByName = new Map((await db.select().from(subteams)).map((s) => [s.name, s.id]));
  const seasonTag = (await db.select().from(tags)).find((t) => t.name === 'KRTI 2026');

  const sizes = new Map<string, number>();
  const files = new Set(
    seedNotes.flatMap((n) => [
      ...n.blocks.filter((b) => b.type === 'image').map((b) => String(b.props?.name)),
      ...(n.attachments ?? []),
    ]),
  );
  for (const file of files) {
    const data = await readFile(assetUrl(file));
    sizes.set(file, data.length);
    await storage.putObject(seedAssetKey(file), data, MIME[extname(file)]!);
  }

  // Reverse order: the list sorts by updated_at, newest first.
  for (const seed of [...seedNotes].reverse()) {
    await db.transaction(async (tx) => {
      const [note] = await tx
        .insert(researchNotes)
        .values({
          clientUuid: seed.clientUuid,
          title: seed.title,
          slug: slugifyTitle(seed.title),
          contentJson: seed.blocks,
          divisionId: divByCode.get(seed.division)!,
          subteamId: subByName.get(seed.subteam) ?? null,
          status: seed.reviewNote ? 'NEEDS_REVIEW' : 'IN_PROGRESS',
          leaderReviewNote: seed.reviewNote ?? null,
          authorId: leaderId,
          lastEditedBy: leaderId,
        })
        .onConflictDoNothing({ target: researchNotes.clientUuid })
        .returning({ id: researchNotes.id });
      if (!note) return;

      if (seasonTag) await tx.insert(noteTags).values({ noteId: note.id, tagId: seasonTag.id });
      for (const file of seed.attachments ?? []) {
        await tx.insert(noteAttachments).values({
          noteId: note.id,
          fileName: file,
          mimeType: MIME[extname(file)]!,
          fileSizeBytes: sizes.get(file)!,
          storageKey: seedAssetKey(file),
          uploadedBy: leaderId,
        });
      }
    });
  }
}
