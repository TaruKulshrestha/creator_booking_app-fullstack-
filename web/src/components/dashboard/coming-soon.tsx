import Link from 'next/link';
import { buttonVariants } from '@/components/ui';

function Illustration() {
  return (
    <svg viewBox="0 0 200 140" className="h-36 w-auto" aria-hidden>
      <rect x="30" y="20" width="140" height="100" rx="14" fill="#f1f5f9" />
      <rect x="46" y="38" width="70" height="10" rx="5" fill="#cbd5e1" />
      <rect x="46" y="56" width="108" height="8" rx="4" fill="#e2e8f0" />
      <rect x="46" y="70" width="92" height="8" rx="4" fill="#e2e8f0" />
      <rect x="46" y="92" width="44" height="14" rx="7" fill="#0f172a" />
      <circle cx="158" cy="30" r="18" fill="#eef2ff" />
      <path d="M158 21v9l6 4" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="40" cy="118" r="6" fill="#c7d2fe" />
      <circle cx="176" cy="104" r="4" fill="#a7f3d0" />
    </svg>
  );
}

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center text-center">
      <Illustration />
      <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-accent">Coming soon</p>
      <h1 className="mt-2 text-2xl text-slate-900">{title}</h1>
      <p className="mt-2 max-w-md text-slate-600">{text}</p>
      <p className="mt-1 text-sm text-slate-500">
        We&apos;re building this right now. Check back soon.
      </p>
      <Link
        href="/dashboard/bookings"
        className={buttonVariants({ variant: 'secondary', className: 'mt-6' })}
      >
        Go to Bookings
      </Link>
    </div>
  );
}
