import Link from 'next/link';
import { Logo, buttonVariants } from '@/components/ui';
import { HealthStatus } from './health-status';

// Temporary home page for Phase 1. Replaced by the landing page in Phase 2.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo />
      <h1 className="text-3xl">Get paid for your time.</h1>
      <p className="text-slate-600">
        Slotly is under construction. The API, database and design system are wired up.
      </p>
      <HealthStatus />
      <Link href="/styleguide" className={buttonVariants({ variant: 'secondary' })}>
        View the design system
      </Link>
    </main>
  );
}
