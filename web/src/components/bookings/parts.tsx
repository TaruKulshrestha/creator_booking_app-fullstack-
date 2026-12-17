import { Phone, Video } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui';
import { cn } from '@/lib/cn';
import { dateKey, dayOfMonth, weekdayShort } from '@/lib/format';
import type { CallMode, DisplayStatus } from '@/lib/types';

export function DateBadge({ date, tz }: { date: string; tz: string }) {
  const isToday = dateKey(date, tz) === dateKey(new Date(), tz);
  return (
    <div
      className={cn(
        'flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border',
        isToday
          ? 'border-slate-900 bg-slate-900 text-white'
          : 'border-slate-200 bg-white text-slate-900',
      )}
    >
      <span
        className={cn(
          'text-[10px] font-semibold tracking-wider',
          isToday ? 'text-slate-300' : 'text-slate-500',
        )}
      >
        {isToday ? 'TODAY' : weekdayShort(date, tz)}
      </span>
      <span className="text-lg font-semibold leading-tight tabular-nums">
        {dayOfMonth(date, tz)}
      </span>
    </div>
  );
}

export function ModeIcon({ mode, className }: { mode: CallMode; className?: string }) {
  const Icon = mode === 'video' ? Video : Phone;
  return (
    <>
      <Icon className={cn('h-3.5 w-3.5', className)} aria-hidden />
      <span className="sr-only">{mode === 'video' ? 'Video call' : 'Voice call'}</span>
    </>
  );
}

const STATUS: Record<DisplayStatus, { label: string; tone: BadgeTone }> = {
  requested: { label: 'Requested', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  completed: { label: 'Completed', tone: 'info' },
  expired: { label: 'Expired', tone: 'neutral' },
  ended: { label: 'Ended', tone: 'neutral' },
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  const s = STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export const DECLINE_REASONS = [
  { value: 'not_available', label: "I'm not available at this time" },
  { value: 'not_a_fit', label: 'Not a good fit' },
  { value: 'price_too_low', label: 'Price is too low' },
  { value: 'other', label: 'Other' },
] as const;
