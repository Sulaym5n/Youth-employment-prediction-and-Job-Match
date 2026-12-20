import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { post, refreshAccessToken, setAccessToken, setSessionExpiredHandler } from '@/services/api';
import type { Role, Session, User } from '@/types/api';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: Status;
  user: User | null;
  startSession: (s: Session) => void;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function homePathFor(role: Role): string {
  return role === 'ADMIN' ? '/admin' : role === 'EMPLOYER' ? '/employer' : '/seeker';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const queryClient = useQueryClient();

  const clear = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus('anonymous');
    queryClient.clear();
  }, [queryClient]);

  const startSession = useCallback((s: Session) => {
    setAccessToken(s.accessToken);
    setUser(s.user);
    setStatus('authenticated');
  }, []);

  // Restore the session from the httpOnly refresh cookie on first load.
  useEffect(() => {
    setSessionExpiredHandler(clear);
    let cancelled = false;
    refreshAccessToken().then((res) => {
      if (cancelled) return;
      if (res) startSession(res as Session);
      else setStatus('anonymous');
    });
    return () => {
      cancelled = true;
    };
  }, [clear, startSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const s = await post<Session>('/auth/login', { email, password });
      startSession(s);
      return s.user;
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    try {
      await post('/auth/logout');
    } finally {
      clear();
    }
  }, [clear]);

  const reloadUser = useCallback(async () => {
    const res = await refreshAccessToken();
    if (res) startSession(res as Session);
  }, [startSession]);

  const value = useMemo(() => ({ status, user, startSession, login, logout, reloadUser }), [status, user, startSession, login, logout, reloadUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
