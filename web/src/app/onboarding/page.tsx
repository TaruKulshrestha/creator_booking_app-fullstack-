'use client';

import { Button, Logo } from '@/components/ui';
import { useAuth } from '@/components/auth/auth-provider';

// Placeholder: the full two-step onboarding is built in Phase 3.
export default function OnboardingPage() {
  const { user, signOut } = useAuth();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <h1 className="text-2xl">Complete your profile</h1>
      <p className="text-sm text-slate-600">
        Signed in as <strong>{user?.email ?? user?.phone}</strong>. Profile setup arrives in the
        next phase.
      </p>
      <Button variant="secondary" onClick={() => void signOut()}>
        Log out
      </Button>
    </main>
  );
}
