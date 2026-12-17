import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui';

/** Dark hero shown until the creator has at least one call type. */
export function SetupHero() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-slate-900 p-6 text-white sm:p-8">
      <div
        className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent/40 blur-3xl"
        aria-hidden
      />
      <div className="relative max-w-xl">
        <h2 className="text-xl sm:text-2xl">Get paid for your time, and let brands come to you</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
          Set your availability and prices, then share your link. Brands can request calls and you
          decide who to accept.
        </p>
        <Link
          href="/dashboard/bookings/settings"
          className={buttonVariants({ variant: 'secondary', className: 'mt-6 border-white' })}
        >
          Set up calls <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
