'use client';

import { Button, Logo } from '@/components/ui';
import { useAuth } from '@/components/auth/auth-provider';

// Placeholder: the dashboard is built in Phase 4.
export default function DashboardPage() {
  const { user, signOut } = useAuth();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <h1 className="text-2xl">Hi {user?.name || 'there'}</h1>
      <Button variant="secondary" onClick={() => void signOut()}>
        Log out
      </Button>
    </main>
  );
}
