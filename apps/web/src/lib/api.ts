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

let accessToken: string | null = null;
let refreshPromise: Promise<RefreshPayload | null> | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

// Deduplicates concurrent refresh calls (including React StrictMode double-mount in dev).
export function refreshSession(): Promise<RefreshPayload | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as Partial<RefreshPayload>;
        if (!data.accessToken || !data.user) return null;
        accessToken = data.accessToken;
        return { accessToken: data.accessToken, user: data.user };
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function tryRefreshToken(): Promise<string | null> {
  const session = await refreshSession();
  return session?.accessToken ?? null;
}

export interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  _retried?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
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
      return apiRequest<T>(path, { ...options, _retried: true });
    }
    onUnauthorized?.();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, (data as { error?: string }).error ?? `Request gagal (${res.status}).`, (data as { details?: unknown }).details);
  }
  return data as T;
}
