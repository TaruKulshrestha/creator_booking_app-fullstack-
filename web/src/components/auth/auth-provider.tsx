'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, onSessionChange, refreshSession, setAccessToken } from '@/lib/api';
import type { Session, User } from '@/lib/types';

type Status = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  status: Status;
  user: User | null;
  /** Store a session returned by login / register / verify / reset */
  signIn: (session: Session) => void;
  signOut: () => Promise<void>;
  signOutEverywhere: () => Promise<void>;
  /** Replace the cached user after a profile change */
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<User | null>(null);
  const queryClient = useQueryClient();

  const apply = useCallback((session: Session | null) => {
    if (session) {
      setAccessToken(session.accessToken);
      setUserState(session.user);
      setStatus('authenticated');
    } else {
      setAccessToken(null);
      setUserState(null);
      setStatus('guest');
    }
  }, []);

  // Restore the session from the refresh cookie on load
  useEffect(() => {
    let cancelled = false;
    refreshSession()
      .then((s) => !cancelled && apply(s))
      .catch(() => !cancelled && apply(null));
    const off = onSessionChange((s) => apply(s));
    return () => {
      cancelled = true;
      off();
    };
  }, [apply]);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      apply(null);
      queryClient.clear();
    }
  }, [apply, queryClient]);

  const signOutEverywhere = useCallback(async () => {
    await authApi.logoutAll();
    apply(null);
    queryClient.clear();
  }, [apply, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      signIn: apply,
      signOut,
      signOutEverywhere,
      setUser: (u) => setUserState(u),
    }),
    [status, user, apply, signOut, signOutEverywhere],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** The signed-in user; only use below an AuthGuard that requires auth. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useUser called without a signed-in user');
  return user;
}
