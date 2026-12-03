import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, ApiError } from './api';
import type { User } from './api';

const TOKEN_KEY = 'potholewatch.token';

interface SessionState {
  user: User | null;
  token: string | null;
  loading: boolean;
  requestCode: (email: string, name: string) => Promise<{ sent: boolean }>;
  verifyCode: (email: string, code: string) => Promise<User>;
  signOut: () => void;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me(token)
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err instanceof ApiError && (err.code === 'BAD_TOKEN' || err.code === 'EXPIRED')) {
          setToken(null);
          try {
            localStorage.removeItem(TOKEN_KEY);
          } catch {
            /* ignore */
          }
        }
      })
      .finally(() => setLoading(false));
  }, [token]);

  const requestCode = useCallback(async (email: string, name: string) => {
    const result = await api.requestCode(email, name);
    return { sent: result.sent };
  }, []);

  const verifyCode = useCallback(async (email: string, code: string) => {
    const result = await api.verifyCode(email, code);
    setToken(result.token);
    setUser(result.user);
    try {
      localStorage.setItem(TOKEN_KEY, result.token);
    } catch {
      /* ignore */
    }
    return result.user;
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, requestCode, verifyCode, signOut }),
    [user, token, loading, requestCode, verifyCode, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

/** Convenience for pages that need a token to write. */
export function requireToken(token: string | null): string {
  if (!token) throw new ApiError('Sign in with your email first.', 'AUTH_REQUIRED');
  return token;
}
