import Link from 'next/link';
import { Logo, buttonVariants } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <p className="mt-10 text-sm font-semibold text-accent">404</p>
      <h1 className="mt-2 text-2xl text-slate-900">Page not found</h1>
      <p className="mt-2 text-slate-600">Sorry, we couldn&apos;t find what you were looking for.</p>
      <Link href="/" className={buttonVariants({ className: 'mt-6' })}>
        Back to home
      </Link>
    </main>
  );
}
