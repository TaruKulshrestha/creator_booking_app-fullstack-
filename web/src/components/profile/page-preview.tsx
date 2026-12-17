import { Lock, Phone, Video } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { DISPLAY_HOST } from '@/lib/constants';

const SAMPLE_CALLS = [
  { title: 'Quick chat', duration: '15 min', mode: Video, price: '₹500' },
  { title: '1:1 Strategy call', duration: '30 min', mode: Video, price: '₹1,500' },
  { title: 'Brand collab discussion', duration: '45 min', mode: Phone, price: '₹3,000' },
];

/** Live preview of the public booking page in a browser-frame mock. */
export function PagePreview({
  name,
  username,
  bio,
  category,
  avatarUrl,
  accent,
}: {
  name: string;
  username: string;
  bio: string;
  category: string;
  avatarUrl: string | null;
  accent: string;
}) {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50"
      aria-label="Preview of your public page"
    >
      <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-500">
          <Lock className="h-3 w-3 shrink-0" aria-hidden />
          <span className="truncate">
            {DISPLAY_HOST}/{username || 'yourname'}
          </span>
        </div>
      </div>
      <div className="h-24 transition-colors duration-300" style={{ backgroundColor: accent }} />
      <div className="px-6 pb-6">
        <Avatar
          src={avatarUrl}
          name={name || 'Your Name'}
          size="xl"
          className="-mt-10 ring-4 ring-white"
        />
        <h3 className="mt-3 text-xl text-slate-900">{name || 'Your Name'}</h3>
        {category && <p className="text-sm font-medium text-slate-500">{category}</p>}
        {bio && <p className="mt-2 text-sm leading-relaxed text-slate-600">{bio}</p>}
        <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Book a call
        </p>
        <div className="mt-2 space-y-2.5">
          {SAMPLE_CALLS.map((c) => (
            <div
              key={c.title}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{c.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <c.mode className="h-3.5 w-3.5" aria-hidden /> {c.duration} · {c.price}
                </p>
              </div>
              <span
                className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-300"
                style={{ backgroundColor: accent }}
              >
                Book
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
