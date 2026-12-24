import { eq } from 'drizzle-orm';
import type { MiddlewareHandler } from 'hono';
import type { AuthUserDTO, UserRole } from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import { divisions, users } from '../db/schema.js';
import { verifyAccessToken } from '../lib/crypto.js';
import { jsonError } from '../lib/errors.js';

export type AppVariables = {
  authUser: AuthUserDTO;
};

export async function loadActiveUserDTO(db: AppDatabase, userId: string): Promise<AuthUserDTO | null> {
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
    .where(eq(users.id, userId))
    .limit(1);

  const row = rows[0];
  if (!row || !row.isActive) return null;
  return {
    ...row,
    role: row.role as UserRole,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createRequireAuth(db: AppDatabase, jwtAccessSecret: string): MiddlewareHandler<{ Variables: AppVariables }> {
  return async (c, next) => {
    const header = c.req.header('Authorization');
    if (!header?.startsWith('Bearer ')) {
      return jsonError(c, 401, 'Sesi tidak valid atau telah berakhir. Silakan login kembali.');
    }
    const token = header.slice('Bearer '.length).trim();
    const payload = await verifyAccessToken(token, jwtAccessSecret);
    if (!payload) {
      return jsonError(c, 401, 'Token akses kedaluwarsa atau tidak valid.');
    }
    const user = await loadActiveUserDTO(db, payload.sub);
    if (!user) {
      return jsonError(c, 401, 'Akun tidak aktif atau tidak ditemukan.');
    }
    c.set('authUser', user);
    await next();
  };
}

export const requireLeader: MiddlewareHandler<{ Variables: AppVariables }> = async (c, next) => {
  const authUser = c.get('authUser');
  if (!authUser || authUser.role !== 'LEADER') {
    return jsonError(c, 403, 'Akses khusus Leader.');
  }
  await next();
};
