import { and, asc, eq, isNull } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import { referenceSchema } from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import { divisions, referenceCategories, referenceReads, references, subteams } from '../db/schema.js';
import { jsonError } from '../lib/errors.js';
import { requireLeader, type AppVariables } from '../middleware/auth.js';

export function createReferenceRoutes(db: AppDatabase, requireAuth: MiddlewareHandler<{ Variables: AppVariables }>) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const categoryId = c.req.query('categoryId');
    const divisionId = c.req.query('divisionId');
    const subteamId = c.req.query('subteamId');

    const conditions = [isNull(references.archivedAt)];
    if (categoryId) conditions.push(eq(references.categoryId, categoryId));
    if (divisionId) conditions.push(eq(references.divisionId, divisionId));
    if (subteamId) conditions.push(eq(references.subteamId, subteamId));

    const userId = c.get('authUser').id;
    const [rows, cats, divs, subs, reads] = await Promise.all([
      db.select().from(references).where(and(...conditions)).orderBy(asc(references.sortOrder), asc(references.title)),
      db.select().from(referenceCategories).orderBy(asc(referenceCategories.sortOrder)),
      db.select().from(divisions),
      db.select().from(subteams),
      db.select().from(referenceReads).where(eq(referenceReads.userId, userId)),
    ]);

    const catMap = new Map(cats.map((ct) => [ct.id, ct.name]));
    const divMap = new Map(divs.map((d) => [d.id, d.name]));
    const subMap = new Map(subs.map((s) => [s.id, s.name]));
    const readSet = new Set(reads.map((r) => r.referenceId));

    return c.json({
      ok: true,
      items: rows.map((r) => ({
        ...r,
        categoryName: catMap.get(r.categoryId) ?? '-',
        divisionName: r.divisionId ? (divMap.get(r.divisionId) ?? null) : null,
        subteamName: r.subteamId ? (subMap.get(r.subteamId) ?? null) : null,
        isRead: readSet.has(r.id),
        updatedAt: r.updatedAt.toISOString(),
      })),
      categories: cats,
    });
  });

  router.post('/', requireLeader, async (c) => {
    const parsed = referenceSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data referensi tidak valid.');
    const [created] = await db
      .insert(references)
      .values({
        ...parsed.data,
        divisionId: parsed.data.divisionId ?? null,
        subteamId: parsed.data.subteamId ?? null,
        createdBy: c.get('authUser').id,
      })
      .returning();
    return c.json({ ok: true, item: created }, 201);
  });

  router.patch('/:id', requireLeader, async (c) => {
    const parsed = referenceSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data referensi tidak valid.');
    const [updated] = await db
      .update(references)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(references.id, c.req.param('id')), isNull(references.archivedAt)))
      .returning();
    if (!updated) return jsonError(c, 404, 'Referensi tidak ditemukan.');
    return c.json({ ok: true, item: updated });
  });

  router.delete('/:id', requireLeader, async (c) => {
    const [archived] = await db
      .update(references)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(references.id, c.req.param('id')))
      .returning({ id: references.id });
    if (!archived) return jsonError(c, 404, 'Referensi tidak ditemukan.');
    return c.json({ ok: true, id: archived.id });
  });

  router.post('/:id/toggle-read', async (c) => {
    const refId = c.req.param('id');
    const userId = c.get('authUser').id;

    const [existing] = await db
      .select()
      .from(referenceReads)
      .where(and(eq(referenceReads.userId, userId), eq(referenceReads.referenceId, refId)))
      .limit(1);

    if (existing) {
      await db
        .delete(referenceReads)
        .where(and(eq(referenceReads.userId, userId), eq(referenceReads.referenceId, refId)));
      return c.json({ ok: true, isRead: false });
    }

    await db.insert(referenceReads).values({ userId, referenceId: refId }).onConflictDoNothing();
    return c.json({ ok: true, isRead: true });
  });

  return router;
}
