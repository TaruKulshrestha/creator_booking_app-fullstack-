import { Suspense } from 'react';
import { AuthGuard, FullPageLoader } from '@/components/auth/guard';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <AuthGuard mode="app">{children}</AuthGuard>
    </Suspense>
  );
}
