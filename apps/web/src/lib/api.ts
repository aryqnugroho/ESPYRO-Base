import type { AuthUserDTO } from '@espyro/shared';

const API_BASE = '/api/v1';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export interface RefreshPayload {
  accessToken: string;
  user: AuthUserDTO;
}

export type RefreshSessionResult =
  | { status: 'ok'; accessToken: string; user: AuthUserDTO }
  | { status: 'unauthorized' }
  | { status: 'offline' };

let accessToken: string | null = null;
let refreshPromise: Promise<RefreshSessionResult> | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

// Deduplicates concurrent refresh calls and distinguishes network/gateway outages from real 401s.
export function refreshSessionResult(): Promise<RefreshSessionResult> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res): Promise<RefreshSessionResult> => {
        if (res.status === 401 || res.status === 403) return { status: 'unauthorized' };
        if (res.status >= 500) return { status: 'offline' };
        if (!res.ok) return { status: 'unauthorized' };
        const data = (await res.json()) as Partial<RefreshPayload>;
        if (!data.accessToken || !data.user) return { status: 'unauthorized' };
        accessToken = data.accessToken;
        return { status: 'ok', accessToken: data.accessToken, user: data.user };
      })
      .catch((): RefreshSessionResult => ({ status: 'offline' }))
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function refreshSession(): Promise<RefreshPayload | null> {
  const result = await refreshSessionResult();
  return result.status === 'ok' ? { accessToken: result.accessToken, user: result.user } : null;
}

async function tryRefreshToken(): Promise<string | null> {
  const session = await refreshSession();
  return session?.accessToken ?? null;
}

export interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  _retried?: boolean;
}

async function apiFetch(path: string, options: RequestOptions = {}): Promise<Response> {
  const { skipAuth = false, _retried = false, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!skipAuth && accessToken) {
    reqHeaders.set('Authorization', `Bearer ${accessToken}`);
  }
  if (rest.body && !(rest.body instanceof FormData) && !(rest.body instanceof Blob) && !reqHeaders.has('Content-Type')) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: reqHeaders,
    credentials: 'include',
  });

  if (res.status === 401 && !skipAuth && !_retried && !path.startsWith('/auth/')) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch(path, { ...options, _retried: true });
    }
    onUnauthorized?.();
  }

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string; details?: unknown };
    throw new ApiError(res.status, data.error ?? `Request gagal (${res.status}).`, data.details);
  }
  return res;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await apiFetch(path, options);
  return (await res.json().catch(() => ({}))) as T;
}

// Types a blob URL may keep. Anything else (HTML, SVG) could run scripts on our origin when opened in a tab.
const INLINE_SAFE_TYPE = /^(image\/(png|jpeg|gif|webp|avif)|video\/|audio\/|application\/pdf)/;

// Files sit behind the Bearer token, which <img src> and <a href> cannot send, so they are fetched into a blob URL.
async function fetchBlobUrl(url: string): Promise<string> {
  const blob = await (await apiFetch(url.slice(API_BASE.length))).blob();
  return URL.createObjectURL(INLINE_SAFE_TYPE.test(blob.type) ? blob : new Blob([blob], { type: 'application/octet-stream' }));
}

// shortcut: note images stay in memory until the tab reloads, add eviction if long sessions use too much memory
const imageUrlCache = new Map<string, Promise<string>>();

export function resolveFileUrl(url: string): Promise<string> {
  if (!url.startsWith(`${API_BASE}/`)) return Promise.resolve(url);
  let pending = imageUrlCache.get(url);
  if (!pending) {
    pending = fetchBlobUrl(url);
    pending.catch(() => imageUrlCache.delete(url));
    imageUrlCache.set(url, pending);
  }
  return pending;
}

export async function downloadFile(url: string, fileName: string): Promise<void> {
  const blobUrl = await fetchBlobUrl(url);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
}
