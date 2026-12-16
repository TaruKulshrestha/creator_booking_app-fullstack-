import { Suspense } from 'react';
import { AuthGuard, FullPageLoader } from '@/components/auth/guard';

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <AuthGuard mode="onboarding">{children}</AuthGuard>
    </Suspense>
  );
}
