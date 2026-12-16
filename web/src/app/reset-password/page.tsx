import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-card';
import { FullPageLoader } from '@/components/auth/guard';
import { ResetPassword } from './reset-password';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <AuthShell>
        <ResetPassword />
      </AuthShell>
    </Suspense>
  );
}
