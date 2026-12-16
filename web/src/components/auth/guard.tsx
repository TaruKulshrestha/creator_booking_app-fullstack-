'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from './auth-provider';
import type { User } from '@/lib/types';

/** Only allow same-site relative paths as redirect targets. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\'))
    return null;
  return next;
}

/** Where a signed-in user belongs */
export function homeFor(user: User, next?: string | null) {
  if (!user.onboarded) return '/onboarding';
  return safeNext(next) ?? '/dashboard';
}

export function FullPageLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

type Mode =
  /** signed-out only (login, forgot password) */
  | 'guest'
  /** signed in but not yet onboarded */
  | 'onboarding'
  /** signed in and onboarded (dashboard) */
  | 'app';

/**
 * Client-side route guard. The access token lives in memory, so guards run after the session is
 * restored from the refresh cookie.
 */
export function AuthGuard({ mode, children }: { mode: Mode; children: React.ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  let redirect: string | null = null;
  if (status === 'authenticated' && user) {
    if (mode === 'guest') redirect = homeFor(user, params.get('next'));
    if (mode === 'onboarding' && user.onboarded) redirect = '/dashboard';
    if (mode === 'app' && !user.onboarded) redirect = '/onboarding';
  } else if (status === 'guest' && mode !== 'guest') {
    const query = params.toString();
    const here = `${pathname}${query ? `?${query}` : ''}`;
    redirect = `/login?next=${encodeURIComponent(here)}`;
  }

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  if (status === 'loading' || redirect) return <FullPageLoader />;
  return <>{children}</>;
}
