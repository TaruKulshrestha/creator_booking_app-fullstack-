import { Phone, Video } from 'lucide-react';
import { Avatar } from '@/components/ui';

const CALLS = [
  { title: '1:1 Strategy call', meta: '30 min', mode: Video, price: '₹1,500' },
  { title: 'Brand collab discussion', meta: '45 min', mode: Phone, price: '₹3,000' },
];
const SLOTS = ['10:00 AM', '10:30 AM', '11:00 AM', '2:00 PM', '2:30 PM', '4:00 PM'];

/** Decorative preview of a creator's public booking page */
export function HeroMock() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-sm">
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-indigo-100 via-white to-emerald-50 blur-2xl" />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
        <div className="h-20 bg-accent" />
        <div className="px-5 pb-5">
          <Avatar name="Aanya Kapoor" size="xl" className="-mt-10 ring-4 ring-white" />
          <p className="mt-3 text-lg font-semibold text-slate-900">Aanya Kapoor</p>
          <p className="text-sm text-slate-500">Content creator · Fashion &amp; lifestyle</p>
          <div className="mt-4 space-y-2">
            {CALLS.map((c) => (
              <div
                key={c.title}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{c.title}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <c.mode className="h-3.5 w-3.5" /> {c.meta}
                  </p>
                </div>
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                  {c.price}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-500">
            Fri, 19 Dec
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {SLOTS.map((s, i) => (
              <span
                key={s}
                className={
                  i === 3
                    ? 'rounded-lg border border-accent bg-accent text-center text-xs font-medium leading-8 text-white'
                    : 'rounded-lg border border-slate-200 text-center text-xs font-medium leading-8 text-slate-700'
                }
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
