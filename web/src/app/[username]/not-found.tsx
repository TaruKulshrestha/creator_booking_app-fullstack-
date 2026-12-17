import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { Logo, buttonVariants } from '@/components/ui';

export default function CreatorNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <Link href="/" aria-label="Slotly home" className="mb-10 rounded-lg">
        <Logo />
      </Link>
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200">
        <SearchX className="h-7 w-7 text-slate-500" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl text-slate-900">We couldn&apos;t find that page</h1>
      <p className="mt-2 max-w-sm text-slate-600">
        The link might be mistyped, or the creator may have changed their username.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
          Go home
        </Link>
        <Link href="/login" className={buttonVariants()}>
          Create your own page
        </Link>
      </div>
    </main>
  );
}
