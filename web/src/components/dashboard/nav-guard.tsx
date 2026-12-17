'use client';

import { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Lets a page with unsaved changes intercept in-app navigation (sidebar links, menus).
 * The blocker returns true when it handled (blocked) the navigation.
 */
type Blocker = (href: string) => boolean;

const NavGuardContext = createContext<{
  setBlocker: (b: Blocker | null) => void;
  navigate: (href: string) => void;
  /** For <Link onClick>: returns true if navigation should be prevented */
  intercept: (href: string) => boolean;
} | null>(null);

export function NavGuardProvider({ children }: { children: React.ReactNode }) {
  const blocker = useRef<Blocker | null>(null);
  const router = useRouter();

  const setBlocker = useCallback((b: Blocker | null) => {
    blocker.current = b;
  }, []);
  const intercept = useCallback((href: string) => !!blocker.current?.(href), []);
  const navigate = useCallback(
    (href: string) => {
      if (!intercept(href)) router.push(href);
    },
    [intercept, router],
  );

  const value = useMemo(
    () => ({ setBlocker, navigate, intercept }),
    [setBlocker, navigate, intercept],
  );
  return <NavGuardContext.Provider value={value}>{children}</NavGuardContext.Provider>;
}

export function useNavGuard() {
  const ctx = useContext(NavGuardContext);
  if (!ctx) throw new Error('useNavGuard must be used inside <NavGuardProvider>');
  return ctx;
}
