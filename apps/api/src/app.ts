import { and, asc, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { cors } from 'hono/cors';
import {
  createDivisionLeaderSchema,
  createInviteSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
  updateUserActiveSchema,
  updateUserRoleSchema,
  type UserRole,
} from '@espyro/shared';
import type { AppDatabase } from './db/client.js';
import {
  airframes,
  batteries,
  divisions,
  inviteLinks,
  motors,
  noteTemplates,
  preflightChecklistTemplates,
  propellers,
  referenceCategories,
  refreshTokens,
  subteams,
  tags,
  users,
} from './db/schema.js';
import { hashPassword, randomToken, sha256Hex, signAccessToken, verifyPassword } from './lib/crypto.js';
import { getPgErrorCode, jsonError } from './lib/errors.js';
import { createRequireAuth, loadActiveUserDTO, requireLeader, type AppVariables } from './middleware/auth.js';
import { createBatteryRoutes } from './modules/batteries.js';
import { createDashboardRoutes } from './modules/dashboard.js';
import { createFlightRoutes } from './modules/flights.js';
import { createNoteRoutes } from './modules/notes.js';
import { createReferenceRoutes } from './modules/references.js';
import { createSettingsRoutes } from './modules/settings.js';
import { createUploadRoutes } from './modules/uploads.js';
import type { LogParserRunner } from './services/logParserRunner.js';
import type { ObjectStorage } from './services/storage.js';

const REFRESH_COOKIE_NAME = 'espyro_refresh';
const REFRESH_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

export interface AppConfig {
  db: AppDatabase;
  jwtAccessSecret: string;
  cookieSecure: boolean;
  corsOrigin: string;
  storage: ObjectStorage;
  tempUploadDir: string;
  logParser: LogParserRunner;
}

export function createApp(config: AppConfig) {
  const { db, jwtAccessSecret, cookieSecure, corsOrigin, storage, tempUploadDir, logParser } = config;
  const app = new Hono<{ Variables: AppVariables }>();
  const requireAuth = createRequireAuth(db, jwtAccessSecret);

  app.use(
    '/api/*',
    cors({
      origin: corsOrigin,
      credentials: true,
      allowHeaders: ['Content-Type', 'Authorization'],
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );

  app.onError((err, c) => {
    console.error('[api]', err);
    return jsonError(c, 500, 'Terjadi kesalahan internal server.');
  });

  // shortcut: in-memory per-process login limiter; move to Cloudflare WAF or shared store if scaling past one API container.
  const loginFailures = new Map<string, number[]>();
  const LOGIN_WINDOW_MS = 5 * 60 * 1000;
  const LOGIN_MAX_FAILS = 25;
  const LOGIN_MAX_BUCKETS = 2000;

  function pruneAttempts(key: string, now: number): number[] {
    const kept = (loginFailures.get(key) ?? []).filter((ts) => now - ts < LOGIN_WINDOW_MS);
    if (kept.length === 0) loginFailures.delete(key);
    else loginFailures.set(key, kept);
    return kept;
  }

  function recordLoginFailure(key: string, now: number) {
    if (!loginFailures.has(key) && loginFailures.size >= LOGIN_MAX_BUCKETS) {
      const oldest = loginFailures.keys().next().value;
      if (oldest) loginFailures.delete(oldest);
    }
    const attempts = pruneAttempts(key, now);
    attempts.push(now);
    loginFailures.set(key, attempts);
  }

  async function issueSession(
    userId: string,
    role: UserRole,
    executor: Pick<AppDatabase, 'insert'> = db,
  ) {
    const rawRefresh = randomToken(32);
    const expiresAt = new Date(Date.now() + REFRESH_TTL_SEC * 1000);
    await executor.insert(refreshTokens).values({
      userId,
      tokenHash: sha256Hex(rawRefresh),
      expiresAt,
    });
    const accessToken = await signAccessToken(userId, role, jwtAccessSecret);
    return { accessToken, rawRefresh, expiresAt };
  }

  function writeRefreshCookie(c: Parameters<typeof setCookie>[0], rawRefresh: string) {
    setCookie(c, REFRESH_COOKIE_NAME, rawRefresh, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: cookieSecure,
      path: '/api/v1/auth',
      maxAge: REFRESH_TTL_SEC,
    });
  }

  const v1 = new Hono<{ Variables: AppVariables }>();

  // Health check
  v1.get('/health', (c) => c.json({ ok: true, service: 'espyro-api', timestamp: new Date().toISOString() }));

  // Auth
  v1.post('/auth/login', async (c) => {
    const parsed = loginSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data login tidak valid.');
    }
    const username = parsed.data.username.toLowerCase();
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || 'local';
    const rateKey = `${ip}:${username}`;
    const now = Date.now();
    if (pruneAttempts(rateKey, now).length >= LOGIN_MAX_FAILS) {
      return jsonError(c, 429, 'Terlalu banyak percobaan login gagal. Coba lagi beberapa menit.');
    }

    const [found] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    if (!found || !found.isActive || !(await verifyPassword(parsed.data.password, found.passwordHash))) {
      recordLoginFailure(rateKey, now);
      return jsonError(c, 401, 'Username atau password salah.');
    }
    const userDto = await loadActiveUserDTO(db, found.id);
    if (!userDto) return jsonError(c, 401, 'Akun tidak aktif.');

    loginFailures.delete(rateKey);
    const { accessToken, rawRefresh } = await issueSession(userDto.id, userDto.role);
    writeRefreshCookie(c, rawRefresh);
    return c.json({ ok: true, accessToken, user: userDto });
  });

  v1.post('/auth/refresh', async (c) => {
    const rawRefresh = getCookie(c, REFRESH_COOKIE_NAME);
    if (!rawRefresh) return jsonError(c, 401, 'Refresh session tidak ditemukan.');

    const hash = sha256Hex(rawRefresh);
    const rotated = await db.transaction(async (tx) => {
      const [tokenRow] = await tx
        .select()
        .from(refreshTokens)
        .where(and(eq(refreshTokens.tokenHash, hash), isNull(refreshTokens.revokedAt)))
        .limit(1);

      if (!tokenRow || tokenRow.expiresAt.getTime() <= Date.now()) {
        return { kind: 'invalid' as const };
      }

      const [revoked] = await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.id, tokenRow.id), isNull(refreshTokens.revokedAt)))
        .returning({ id: refreshTokens.id });

      if (!revoked) return { kind: 'invalid' as const };

      const userDto = await loadActiveUserDTO(tx as unknown as AppDatabase, tokenRow.userId);
      if (!userDto) return { kind: 'invalid' as const };

      const session = await issueSession(userDto.id, userDto.role, tx);
      return { kind: 'ok' as const, userDto, ...session };
    });

    if (rotated.kind !== 'ok') {
      deleteCookie(c, REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
      return jsonError(c, 401, 'Refresh session kedaluwarsa atau sudah digunakan.');
    }

    writeRefreshCookie(c, rotated.rawRefresh);
    return c.json({ ok: true, accessToken: rotated.accessToken, user: rotated.userDto });
  });

  v1.post('/auth/logout', async (c) => {
    const rawRefresh = getCookie(c, REFRESH_COOKIE_NAME);
    if (rawRefresh) {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(eq(refreshTokens.tokenHash, sha256Hex(rawRefresh)));
    }
    deleteCookie(c, REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return c.json({ ok: true });
  });

  v1.get('/auth/me', requireAuth, (c) => c.json({ ok: true, user: c.get('authUser') }));

  // Public invite validation
  v1.get('/invites/:token/validate', async (c) => {
    const token = c.req.param('token');
    const [invite] = await db.select().from(inviteLinks).where(eq(inviteLinks.token, token)).limit(1);
    if (!invite) return jsonError(c, 404, 'Link undangan tidak ditemukan.');
    if (invite.revokedAt) return jsonError(c, 410, 'Link undangan telah dicabut oleh Leader.');
    if (invite.expiresAt.getTime() <= Date.now()) return jsonError(c, 410, 'Link undangan telah kedaluwarsa.');
    if (invite.maxUses !== null && invite.usedCount >= invite.maxUses) {
      return jsonError(c, 410, 'Kuota link undangan sudah habis.');
    }

    return c.json({
      ok: true,
      valid: true,
      expiresAt: invite.expiresAt.toISOString(),
      remainingUses: invite.maxUses === null ? null : Math.max(0, invite.maxUses - invite.usedCount),
    });
  });

  v1.post('/auth/register', async (c) => {
    const parsed = registerSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data registrasi tidak valid.');
    }
    const input = parsed.data;
    const username = input.username.toLowerCase();

    try {
      const createdUserId = await db.transaction(async (tx) => {
        const [invite] = await tx.select().from(inviteLinks).where(eq(inviteLinks.token, input.token)).limit(1);
        if (!invite || invite.revokedAt || invite.expiresAt.getTime() <= Date.now()) {
          throw { status: 410, message: 'Link undangan tidak valid atau sudah kedaluwarsa.' };
        }
        if (invite.maxUses !== null && invite.usedCount >= invite.maxUses) {
          throw { status: 410, message: 'Kuota link undangan sudah habis.' };
        }

        const [inserted] = await tx
          .insert(users)
          .values({
            username,
            email: null,
            passwordHash: await hashPassword(input.password),
            fullName: input.fullName,
            nrp: input.nrp,
            studyProgram: input.studyProgram,
            batchYear: input.batchYear,
            role: 'MEMBER',
          })
          .returning({ id: users.id });

        const updatedInvites = await tx
          .update(inviteLinks)
          .set({ usedCount: sql`${inviteLinks.usedCount} + 1` })
          .where(
            and(
              eq(inviteLinks.id, invite.id),
              isNull(inviteLinks.revokedAt),
              sql`(${inviteLinks.maxUses} IS NULL OR ${inviteLinks.usedCount} < ${inviteLinks.maxUses})`,
            ),
          )
          .returning({ id: inviteLinks.id });

        if (updatedInvites.length === 0) {
          throw { status: 410, message: 'Kuota link undangan sudah habis.' };
        }
        return inserted!.id;
      });

      const userDto = await loadActiveUserDTO(db, createdUserId);
      if (!userDto) return jsonError(c, 500, 'Gagal memuat akun baru.');

      const { accessToken, rawRefresh } = await issueSession(userDto.id, userDto.role);
      writeRefreshCookie(c, rawRefresh);
      return c.json({ ok: true, accessToken, user: userDto }, 201);
    } catch (err) {
      const custom = err as { status?: number; message?: string };
      if (custom?.status === 410) {
        return jsonError(c, custom.status, custom.message ?? 'Link undangan tidak valid.');
      }
      if (getPgErrorCode(err) === '23505') {
        return jsonError(c, 409, 'Username atau NRP sudah terdaftar.');
      }
      throw err;
    }
  });

  // Leader Invite Management
  v1.get('/invites', requireAuth, requireLeader, async (c) => {
    const rows = await db
      .select({
        id: inviteLinks.id,
        token: inviteLinks.token,
        expiresAt: inviteLinks.expiresAt,
        maxUses: inviteLinks.maxUses,
        usedCount: inviteLinks.usedCount,
        revokedAt: inviteLinks.revokedAt,
        createdAt: inviteLinks.createdAt,
        createdByName: users.fullName,
      })
      .from(inviteLinks)
      .innerJoin(users, eq(inviteLinks.createdBy, users.id))
      .orderBy(desc(inviteLinks.createdAt));

    return c.json({
      ok: true,
      items: rows.map((r) => ({
        ...r,
        expiresAt: r.expiresAt.toISOString(),
        revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  v1.post('/invites', requireAuth, requireLeader, async (c) => {
    const parsed = createInviteSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Konfigurasi undangan tidak valid.');
    }
    const authUser = c.get('authUser');
    const expiresAt = new Date(Date.now() + parsed.data.expiresInHours * 3600 * 1000);
    const [created] = await db
      .insert(inviteLinks)
      .values({
        token: randomToken(24),
        createdBy: authUser.id,
        expiresAt,
        maxUses: parsed.data.maxUses,
      })
      .returning();

    return c.json(
      {
        ok: true,
        invite: {
          ...created!,
          expiresAt: created!.expiresAt.toISOString(),
          revokedAt: null,
          createdAt: created!.createdAt.toISOString(),
        },
      },
      201,
    );
  });

  v1.delete('/invites/:id', requireAuth, requireLeader, async (c) => {
    const id = c.req.param('id');
    const [revoked] = await db
      .update(inviteLinks)
      .set({ revokedAt: new Date() })
      .where(and(eq(inviteLinks.id, id), isNull(inviteLinks.revokedAt)))
      .returning({ id: inviteLinks.id });
    if (!revoked) return jsonError(c, 404, 'Link undangan tidak ditemukan atau sudah dicabut.');
    return c.json({ ok: true, id: revoked.id });
  });

  // Crew & Profile
  v1.get('/users', requireAuth, async (c) => {
    const rows = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        nrp: users.nrp,
        studyProgram: users.studyProgram,
        batchYear: users.batchYear,
        divisionId: users.divisionId,
        divisionName: divisions.name,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .leftJoin(divisions, eq(users.divisionId, divisions.id))
      .orderBy(
        sql`CASE ${users.role} WHEN 'LEADER' THEN 0 WHEN 'DIVISION_LEADER' THEN 1 ELSE 2 END`,
        asc(divisions.sortOrder),
        asc(users.fullName),
      );

    return c.json({
      ok: true,
      items: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    });
  });

  v1.patch('/users/me', requireAuth, async (c) => {
    const parsed = updateProfileSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data profil tidak valid.');
    }
    const authUser = c.get('authUser');
    const input = parsed.data;
    const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };

    if (input.fullName !== undefined) updates.fullName = input.fullName;
    if (input.studyProgram !== undefined) updates.studyProgram = input.studyProgram;
    if (input.batchYear !== undefined) updates.batchYear = input.batchYear;
    if (input.newPassword && input.currentPassword) {
      const [existing] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, authUser.id)).limit(1);
      if (!existing || !(await verifyPassword(input.currentPassword, existing.passwordHash))) {
        return jsonError(c, 400, 'Password saat ini salah.');
      }
      updates.passwordHash = await hashPassword(input.newPassword);
    }

    await db.update(users).set(updates).where(eq(users.id, authUser.id));
    const userDto = await loadActiveUserDTO(db, authUser.id);
    return c.json({ ok: true, user: userDto });
  });

  async function isActiveDivision(id: string) {
    const [div] = await db
      .select({ id: divisions.id })
      .from(divisions)
      .where(and(eq(divisions.id, id), eq(divisions.isActive, true)))
      .limit(1);
    return Boolean(div);
  }

  // Runs before a new appointment, inside its transaction: one leader per division.
  async function vacateDivision(tx: Parameters<Parameters<AppDatabase['transaction']>[0]>[0], divisionId: string) {
    await tx
      .update(users)
      .set({ role: 'MEMBER', divisionId: null, updatedAt: new Date() })
      .where(and(eq(users.role, 'DIVISION_LEADER'), eq(users.divisionId, divisionId)));
  }

  // Invite links only ever create Members; this is the one way to create a leader account.
  v1.post('/users', requireAuth, requireLeader, async (c) => {
    const parsed = createDivisionLeaderSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data akun tidak valid.');
    }
    const { password, ...profile } = parsed.data;
    if (!(await isActiveDivision(profile.divisionId))) {
      return jsonError(c, 400, 'Divisi tidak ditemukan atau tidak aktif.');
    }
    try {
      const id = await db.transaction(async (tx) => {
        await vacateDivision(tx, profile.divisionId);
        const [created] = await tx
          .insert(users)
          .values({ ...profile, passwordHash: await hashPassword(password), role: 'DIVISION_LEADER' })
          .returning({ id: users.id });
        return created!.id;
      });
      return c.json({ ok: true, user: await loadActiveUserDTO(db, id) }, 201);
    } catch (err) {
      if (getPgErrorCode(err) === '23505') return jsonError(c, 409, 'Username atau NRP sudah terdaftar.');
      throw err;
    }
  });

  // Appoint or dismiss a division leader, or hand over the single Leader role
  v1.patch('/users/:id/role', requireAuth, requireLeader, async (c) => {
    const targetId = c.req.param('id');
    const parsed = updateUserRoleSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Role tidak valid.');
    }
    const authUser = c.get('authUser');
    const input = parsed.data;
    if (input.role !== 'LEADER' && targetId === authUser.id) {
      return jsonError(c, 400, 'Pilih anggota lain untuk menjadi Leader terlebih dahulu (handover).');
    }

    const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
    if (!target || !target.isActive) return jsonError(c, 404, 'Anggota aktif tidak ditemukan.');

    const divisionId = input.role === 'DIVISION_LEADER' ? input.divisionId : null;
    if (divisionId && !(await isActiveDivision(divisionId))) {
      return jsonError(c, 400, 'Divisi tidak ditemukan atau tidak aktif.');
    }

    await db.transaction(async (tx) => {
      if (divisionId) await vacateDivision(tx, divisionId);
      if (input.role === 'LEADER') {
        await tx
          .update(users)
          .set({ role: 'MEMBER', updatedAt: new Date() })
          .where(and(eq(users.role, 'LEADER'), ne(users.id, targetId)));
      }
      await tx.update(users).set({ role: input.role, divisionId, updatedAt: new Date() }).where(eq(users.id, targetId));
    });

    const updated = await loadActiveUserDTO(db, targetId);
    return c.json({ ok: true, user: updated });
  });

  v1.patch('/users/:id/active', requireAuth, requireLeader, async (c) => {
    const targetId = c.req.param('id');
    const parsed = updateUserActiveSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Status tidak valid.');
    }
    const authUser = c.get('authUser');
    if (targetId === authUser.id && !parsed.data.isActive) {
      return jsonError(c, 400, 'Leader aktif tidak dapat menonaktifkan akunnya sendiri.');
    }

    const [updated] = await db
      .update(users)
      .set({
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
        // An archived division leader gives up the post, so the division can get a new one.
        ...(parsed.data.isActive ? {} : { role: 'MEMBER', divisionId: null }),
      })
      .where(eq(users.id, targetId))
      .returning({ id: users.id, isActive: users.isActive });
    if (!updated) return jsonError(c, 404, 'Anggota tidak ditemukan.');

    if (!parsed.data.isActive) {
      await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, targetId));
    }
    return c.json({ ok: true, user: updated });
  });

  // Bootstrap endpoint for Dexie offline cache & dynamic dropdowns
  v1.get('/sync/bootstrap', requireAuth, async (c) => {
    const [
      divisionRows,
      subteamRows,
      tagRows,
      motorRows,
      propellerRows,
      airframeRows,
      checklistRows,
      batteryRows,
      noteTemplateRows,
      refCatRows,
    ] = await Promise.all([
      db.select().from(divisions).orderBy(asc(divisions.sortOrder), asc(divisions.name)),
      db.select().from(subteams).orderBy(asc(subteams.sortOrder), asc(subteams.name)),
      db.select().from(tags).orderBy(asc(tags.category), asc(tags.name)),
      db.select().from(motors).orderBy(asc(motors.name)),
      db.select().from(propellers).orderBy(asc(propellers.name)),
      db.select().from(airframes).where(isNull(airframes.archivedAt)).orderBy(asc(airframes.regCode)),
      db.select().from(preflightChecklistTemplates).orderBy(asc(preflightChecklistTemplates.sortOrder)),
      db.select().from(batteries).where(isNull(batteries.archivedAt)).orderBy(asc(batteries.packCode)),
      db.select().from(noteTemplates).orderBy(asc(noteTemplates.name)),
      db.select().from(referenceCategories).orderBy(asc(referenceCategories.sortOrder), asc(referenceCategories.name)),
    ]);

    return c.json({
      ok: true,
      syncedAt: new Date().toISOString(),
      currentUser: c.get('authUser'),
      divisions: divisionRows,
      subteams: subteamRows,
      tags: tagRows,
      motors: motorRows,
      propellers: propellerRows,
      airframes: airframeRows,
      checklists: checklistRows,
      batteries: batteryRows,
      noteTemplates: noteTemplateRows,
      referenceCategories: refCatRows,
    });
  });

  v1.route('/dashboard', createDashboardRoutes(db, requireAuth));
  v1.route('/settings', createSettingsRoutes(db, requireAuth));
  v1.route('/batteries', createBatteryRoutes(db, requireAuth));
  v1.route('/uploads', createUploadRoutes(db, requireAuth, { storage, tempUploadDir, logParser }));
  v1.route('/flights', createFlightRoutes(db, requireAuth, storage));
  v1.route('/notes', createNoteRoutes(db, requireAuth));
  v1.route('/references', createReferenceRoutes(db, requireAuth));

  app.route('/api/v1', v1);
  return app;
}
