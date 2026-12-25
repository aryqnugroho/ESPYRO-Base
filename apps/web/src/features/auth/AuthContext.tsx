import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUserDTO, CachedUserAttribution, LoginInput, RegisterInput } from '@espyro/shared';
import { apiRequest, refreshSessionResult, setAccessToken, setUnauthorizedHandler } from '../../lib/api';
import { saveUserAttributionCache } from '../../offline/syncEngine';

const USER_CACHE_KEY = 'espyro_cached_user';

function readUserCache(): AuthUserDTO | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUserDTO>;
    if (!parsed.id || !parsed.username || !parsed.fullName || !parsed.role) return null;
    return parsed as AuthUserDTO;
  } catch {
    return null;
  }
}

function writeUserCache(user: AuthUserDTO | null) {
  if (!user) {
    localStorage.removeItem(USER_CACHE_KEY);
    void saveUserAttributionCache(null).catch(() => undefined);
    return;
  }
  const attribution: CachedUserAttribution = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    divisionId: user.divisionId,
    divisionName: user.divisionName,
  };
  localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  void saveUserAttributionCache(attribution).catch(() => undefined);
}

interface AuthContextValue {
  user: AuthUserDTO | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  setUser: (user: AuthUserDTO) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const setUser = useCallback((next: AuthUserDTO) => {
    setUserState(next);
    writeUserCache(next);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUserState(null);
    writeUserCache(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    refreshSessionResult()
      .then((res) => {
        if (!active) return;
        if (res.status === 'ok') {
          setAccessToken(res.accessToken);
          setUser(res.user);
        } else if (res.status === 'offline') {
          const cached = readUserCache();
          if (cached) setUserState(cached);
          else clearSession();
        } else {
          clearSession();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clearSession, setUser]);

  const login = useCallback(
    async (input: LoginInput) => {
      const res = await apiRequest<{ accessToken: string; user: AuthUserDTO }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
        skipAuth: true,
      });
      setAccessToken(res.accessToken);
      setUser(res.user);
    },
    [setUser],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const res = await apiRequest<{ accessToken: string; user: AuthUserDTO }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
        skipAuth: true,
      });
      setAccessToken(res.accessToken);
      setUser(res.user);
    },
    [setUser],
  );

  const logout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST', skipAuth: true }).catch(() => undefined);
    clearSession();
  }, [clearSession]);

  const refreshMe = useCallback(async () => {
    const res = await apiRequest<{ user: AuthUserDTO }>('/auth/me');
    setUser(res.user);
  }, [setUser]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshMe, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
