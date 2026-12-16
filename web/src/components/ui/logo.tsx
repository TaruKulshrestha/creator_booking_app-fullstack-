import { cn } from '@/lib/cn';

/** Slotly mark: a dark tile with two "slots", one booked (with an accent dot). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('h-8 w-8', className)}>
      <rect width="32" height="32" rx="8" fill="#0f172a" />
      <rect x="7" y="9" width="18" height="5" rx="2.5" fill="#fff" opacity=".35" />
      <rect x="7" y="18" width="11" height="5" rx="2.5" fill="#fff" />
      <circle cx="23" cy="20.5" r="2.5" fill="#818cf8" />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900',
        className,
      )}
    >
      <LogoMark className={markClassName} />
      Slotly
    </span>
  );
}
