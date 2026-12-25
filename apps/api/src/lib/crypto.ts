import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { sign, verify } from 'hono/jwt';
import { USER_ROLES, type UserRole } from '@espyro/shared';

const scryptAsync = promisify(scrypt);
const SCRYPT_KEY_LEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, SCRYPT_KEY_LEN)) as Buffer;
  return `scrypt:${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = (await scryptAsync(password, salt, expected.length)) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  exp: number;
}

export async function signAccessToken(userId: string, role: UserRole, secret: string, ttlSec = 900): Promise<string> {
  return sign(
    {
      sub: userId,
      role,
      exp: Math.floor(Date.now() / 1000) + ttlSec,
    },
    secret,
    'HS256',
  );
}

export async function verifyAccessToken(token: string, secret: string): Promise<AccessTokenPayload | null> {
  try {
    const payload = await verify(token, secret, 'HS256');
    if (typeof payload.sub !== 'string' || !USER_ROLES.includes(payload.role as UserRole)) {
      return null;
    }
    return payload as unknown as AccessTokenPayload;
  } catch {
    return null;
  }
}
