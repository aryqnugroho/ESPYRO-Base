import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export function getPgErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof e.code === 'string') return e.code;
  if (e.cause && typeof e.cause.code === 'string') return e.cause.code;
  return undefined;
}

export function jsonError(c: Context, status: ContentfulStatusCode, message: string, details?: unknown) {
  return c.json({ ok: false, error: message, ...(details !== undefined ? { details } : {}) }, status);
}
