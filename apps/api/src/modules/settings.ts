import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import {
  airframeSchema,
  checklistTemplateSchema,
  divisionSchema,
  motorSchema,
  noteTemplateSchema,
  propellerSchema,
  referenceCategorySchema,
  subteamSchema,
  tagSchema,
} from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import {
  airframes,
  divisions,
  motors,
  noteTemplates,
  preflightChecklistTemplates,
  propellers,
  referenceCategories,
  subteams,
  tags,
} from '../db/schema.js';
import { getPgErrorCode, jsonError } from '../lib/errors.js';
import { requireLeader, type AppVariables } from '../middleware/auth.js';

function handleDbError(c: Context, err: unknown, duplicateMsg: string) {
  const code = getPgErrorCode(err);
  if (code === '23505') return jsonError(c, 409, duplicateMsg);
  if (code === '23503') return jsonError(c, 400, 'Referensi data tidak valid.');
  throw err;
}

function handleDeleteError(c: Context, err: unknown, inUseMsg: string) {
  if (getPgErrorCode(err) === '23503') return jsonError(c, 409, inUseMsg);
  throw err;
}

export function createSettingsRoutes(db: AppDatabase, requireAuth: MiddlewareHandler<{ Variables: AppVariables }>) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use('*', requireAuth);

  // Divisions
  router.get('/divisions', async (c) => {
    const items = await db.select().from(divisions).orderBy(asc(divisions.sortOrder), asc(divisions.name));
    return c.json({ ok: true, items });
  });
  router.post('/divisions', requireLeader, async (c) => {
    const parsed = divisionSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data divisi tidak valid.');
    try {
      const [item] = await db.insert(divisions).values(parsed.data).returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Kode divisi sudah ada.');
    }
  });
  router.patch('/divisions/:id', requireLeader, async (c) => {
    const parsed = divisionSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data divisi tidak valid.');
    try {
      const [item] = await db
        .update(divisions)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(divisions.id, c.req.param('id')))
        .returning();
      if (!item) return jsonError(c, 404, 'Divisi tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Kode divisi sudah ada.');
    }
  });
  router.delete('/divisions/:id', requireLeader, async (c) => {
    try {
      const [item] = await db.delete(divisions).where(eq(divisions.id, c.req.param('id'))).returning({ id: divisions.id });
      if (!item) return jsonError(c, 404, 'Divisi tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Divisi masih dipakai oleh data lain. Nonaktifkan saja agar riwayat tetap aman.');
    }
  });

  // Subteams
  router.get('/subteams', async (c) => {
    const items = await db.select().from(subteams).orderBy(asc(subteams.sortOrder), asc(subteams.name));
    return c.json({ ok: true, items });
  });
  router.post('/subteams', requireLeader, async (c) => {
    const parsed = subteamSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data sub-tim tidak valid.');
    try {
      const [item] = await db.insert(subteams).values(parsed.data).returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Nama sub-tim sudah ada.');
    }
  });
  router.patch('/subteams/:id', requireLeader, async (c) => {
    const parsed = subteamSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data sub-tim tidak valid.');
    try {
      const [item] = await db
        .update(subteams)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(subteams.id, c.req.param('id')))
        .returning();
      if (!item) return jsonError(c, 404, 'Sub-tim tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Nama sub-tim sudah ada.');
    }
  });
  router.delete('/subteams/:id', requireLeader, async (c) => {
    try {
      const [item] = await db.delete(subteams).where(eq(subteams.id, c.req.param('id'))).returning({ id: subteams.id });
      if (!item) return jsonError(c, 404, 'Sub-tim tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Sub-tim masih dipakai oleh catatan atau referensi. Nonaktifkan saja.');
    }
  });

  // Tags
  router.get('/tags', async (c) => {
    const items = await db.select().from(tags).orderBy(asc(tags.category), asc(tags.name));
    return c.json({ ok: true, items });
  });
  router.post('/tags', requireLeader, async (c) => {
    const parsed = tagSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data tag tidak valid.');
    try {
      const [item] = await db.insert(tags).values(parsed.data).returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Nama tag sudah ada.');
    }
  });
  router.patch('/tags/:id', requireLeader, async (c) => {
    const parsed = tagSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data tag tidak valid.');
    try {
      const [item] = await db.update(tags).set(parsed.data).where(eq(tags.id, c.req.param('id'))).returning();
      if (!item) return jsonError(c, 404, 'Tag tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Nama tag sudah ada.');
    }
  });
  router.delete('/tags/:id', requireLeader, async (c) => {
    try {
      const [item] = await db.delete(tags).where(eq(tags.id, c.req.param('id'))).returning({ id: tags.id });
      if (!item) return jsonError(c, 404, 'Tag tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Tag masih dipakai oleh data lain. Nonaktifkan saja.');
    }
  });

  // Motors
  router.get('/motors', async (c) => {
    const items = await db.select().from(motors).orderBy(asc(motors.name));
    return c.json({ ok: true, items });
  });
  router.post('/motors', requireLeader, async (c) => {
    const parsed = motorSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data motor tidak valid.');
    try {
      const [item] = await db.insert(motors).values(parsed.data).returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Nama motor sudah ada.');
    }
  });
  router.patch('/motors/:id', requireLeader, async (c) => {
    const parsed = motorSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data motor tidak valid.');
    try {
      const [item] = await db.update(motors).set(parsed.data).where(eq(motors.id, c.req.param('id'))).returning();
      if (!item) return jsonError(c, 404, 'Motor tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Nama motor sudah ada.');
    }
  });
  router.delete('/motors/:id', requireLeader, async (c) => {
    try {
      const id = c.req.param('id');
      // An archived airframe is hidden, so its default must not lock the part forever. Flights keep name snapshots.
      const [item] = await db.transaction(async (tx) => {
        await tx.update(airframes).set({ defaultMotorId: null }).where(and(eq(airframes.defaultMotorId, id), isNotNull(airframes.archivedAt)));
        return tx.delete(motors).where(eq(motors.id, id)).returning({ id: motors.id });
      });
      if (!item) return jsonError(c, 404, 'Motor tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Motor masih dipakai sebagai default airframe. Nonaktifkan saja.');
    }
  });

  // Propellers
  router.get('/propellers', async (c) => {
    const items = await db.select().from(propellers).orderBy(asc(propellers.name));
    return c.json({ ok: true, items });
  });
  router.post('/propellers', requireLeader, async (c) => {
    const parsed = propellerSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data propeller tidak valid.');
    try {
      const [item] = await db.insert(propellers).values(parsed.data).returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Nama propeller sudah ada.');
    }
  });
  router.patch('/propellers/:id', requireLeader, async (c) => {
    const parsed = propellerSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data propeller tidak valid.');
    try {
      const [item] = await db
        .update(propellers)
        .set(parsed.data)
        .where(eq(propellers.id, c.req.param('id')))
        .returning();
      if (!item) return jsonError(c, 404, 'Propeller tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Nama propeller sudah ada.');
    }
  });
  router.delete('/propellers/:id', requireLeader, async (c) => {
    try {
      const id = c.req.param('id');
      const [item] = await db.transaction(async (tx) => {
        await tx.update(airframes).set({ defaultPropellerId: null }).where(and(eq(airframes.defaultPropellerId, id), isNotNull(airframes.archivedAt)));
        return tx.delete(propellers).where(eq(propellers.id, id)).returning({ id: propellers.id });
      });
      if (!item) return jsonError(c, 404, 'Propeller tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Propeller masih dipakai sebagai default airframe. Nonaktifkan saja.');
    }
  });

  // Airframes (enriched with division/motor/prop names; soft delete via archivedAt)
  router.get('/airframes', async (c) => {
    const [rows, divList, motorList, propList] = await Promise.all([
      db.select().from(airframes).where(isNull(airframes.archivedAt)).orderBy(asc(airframes.regCode)),
      db.select().from(divisions),
      db.select().from(motors),
      db.select().from(propellers),
    ]);
    const divMap = new Map(divList.map((d) => [d.id, d.name]));
    const motorMap = new Map(motorList.map((m) => [m.id, m.name]));
    const propMap = new Map(propList.map((p) => [p.id, p.name]));

    const items = rows.map((a) => ({
      ...a,
      divisionName: divMap.get(a.divisionId) ?? '-',
      defaultMotorName: a.defaultMotorId ? (motorMap.get(a.defaultMotorId) ?? null) : null,
      defaultPropellerName: a.defaultPropellerId ? (propMap.get(a.defaultPropellerId) ?? null) : null,
    }));
    return c.json({ ok: true, items });
  });
  router.post('/airframes', requireLeader, async (c) => {
    const parsed = airframeSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data airframe tidak valid.');
    try {
      const [item] = await db
        .insert(airframes)
        .values({
          ...parsed.data,
          defaultMotorId: parsed.data.defaultMotorId ?? null,
          defaultPropellerId: parsed.data.defaultPropellerId ?? null,
        })
        .returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Kode registrasi airframe sudah ada.');
    }
  });
  router.patch('/airframes/:id', requireLeader, async (c) => {
    const parsed = airframeSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data airframe tidak valid.');
    try {
      const [item] = await db
        .update(airframes)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(airframes.id, c.req.param('id')))
        .returning();
      if (!item) return jsonError(c, 404, 'Airframe tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Kode registrasi airframe sudah ada.');
    }
  });
  router.delete('/airframes/:id', requireLeader, async (c) => {
    const [item] = await db
      .update(airframes)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(airframes.id, c.req.param('id')))
      .returning({ id: airframes.id });
    if (!item) return jsonError(c, 404, 'Airframe tidak ditemukan.');
    return c.json({ ok: true, id: item.id });
  });

  // Pre-Flight Checklists
  router.get('/checklists', async (c) => {
    const items = await db
      .select()
      .from(preflightChecklistTemplates)
      .orderBy(asc(preflightChecklistTemplates.sortOrder), asc(preflightChecklistTemplates.label));
    return c.json({ ok: true, items });
  });
  router.post('/checklists', requireLeader, async (c) => {
    const parsed = checklistTemplateSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Item checklist tidak valid.');
    try {
      const [item] = await db
        .insert(preflightChecklistTemplates)
        .values({ ...parsed.data, divisionId: parsed.data.divisionId ?? null })
        .returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Item checklist gagal disimpan.');
    }
  });
  router.patch('/checklists/:id', requireLeader, async (c) => {
    const parsed = checklistTemplateSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Item checklist tidak valid.');
    try {
      const [item] = await db
        .update(preflightChecklistTemplates)
        .set(parsed.data)
        .where(eq(preflightChecklistTemplates.id, c.req.param('id')))
        .returning();
      if (!item) return jsonError(c, 404, 'Item checklist tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Item checklist gagal diperbarui.');
    }
  });
  router.delete('/checklists/:id', requireLeader, async (c) => {
    try {
      const [item] = await db
        .delete(preflightChecklistTemplates)
        .where(eq(preflightChecklistTemplates.id, c.req.param('id')))
        .returning({ id: preflightChecklistTemplates.id });
      if (!item) return jsonError(c, 404, 'Item checklist tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Item checklist masih dipakai oleh data lain. Nonaktifkan saja.');
    }
  });

  // Note Templates
  router.get('/templates', async (c) => {
    const items = await db.select().from(noteTemplates).orderBy(asc(noteTemplates.name));
    return c.json({ ok: true, items });
  });
  router.post('/templates', requireLeader, async (c) => {
    const parsed = noteTemplateSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Template tidak valid.');
    try {
      const [item] = await db
        .insert(noteTemplates)
        .values({ ...parsed.data, createdBy: c.get('authUser').id })
        .returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Nama template sudah ada.');
    }
  });
  router.patch('/templates/:id', requireLeader, async (c) => {
    const parsed = noteTemplateSchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Template tidak valid.');
    try {
      const [item] = await db
        .update(noteTemplates)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(noteTemplates.id, c.req.param('id')))
        .returning();
      if (!item) return jsonError(c, 404, 'Template tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Nama template sudah ada.');
    }
  });
  router.delete('/templates/:id', requireLeader, async (c) => {
    try {
      const [item] = await db.delete(noteTemplates).where(eq(noteTemplates.id, c.req.param('id'))).returning({ id: noteTemplates.id });
      if (!item) return jsonError(c, 404, 'Template tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Template masih dipakai oleh data lain. Nonaktifkan saja.');
    }
  });

  // Reference Categories
  router.get('/reference-categories', async (c) => {
    const items = await db
      .select()
      .from(referenceCategories)
      .orderBy(asc(referenceCategories.sortOrder), asc(referenceCategories.name));
    return c.json({ ok: true, items });
  });
  router.post('/reference-categories', requireLeader, async (c) => {
    const parsed = referenceCategorySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Kategori referensi tidak valid.');
    try {
      const [item] = await db.insert(referenceCategories).values(parsed.data).returning();
      return c.json({ ok: true, item }, 201);
    } catch (err) {
      return handleDbError(c, err, 'Nama kategori sudah ada.');
    }
  });
  router.patch('/reference-categories/:id', requireLeader, async (c) => {
    const parsed = referenceCategorySchema.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Kategori referensi tidak valid.');
    try {
      const [item] = await db
        .update(referenceCategories)
        .set(parsed.data)
        .where(eq(referenceCategories.id, c.req.param('id')))
        .returning();
      if (!item) return jsonError(c, 404, 'Kategori referensi tidak ditemukan.');
      return c.json({ ok: true, item });
    } catch (err) {
      return handleDbError(c, err, 'Nama kategori sudah ada.');
    }
  });
  router.delete('/reference-categories/:id', requireLeader, async (c) => {
    try {
      const [item] = await db
        .delete(referenceCategories)
        .where(eq(referenceCategories.id, c.req.param('id')))
        .returning({ id: referenceCategories.id });
      if (!item) return jsonError(c, 404, 'Kategori referensi tidak ditemukan.');
      return c.json({ ok: true, id: item.id });
    } catch (err) {
      return handleDeleteError(c, err, 'Kategori masih dipakai oleh referensi. Nonaktifkan saja agar riwayat tetap aman.');
    }
  });

  return router;
}
