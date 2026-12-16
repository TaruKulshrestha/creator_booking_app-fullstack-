import { Suspense } from 'react';
import { AuthGuard, FullPageLoader } from '@/components/auth/guard';
import { AuthShell } from '@/components/auth/auth-card';

// Signed-in users are redirected away from these pages.
export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <AuthGuard mode="guest">
        <AuthShell>{children}</AuthShell>
      </AuthGuard>
    </Suspense>
  );
}
