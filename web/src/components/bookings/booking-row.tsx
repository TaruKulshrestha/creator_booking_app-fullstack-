'use client';

import Link from 'next/link';
import { Ban, CheckCircle2, MoreHorizontal } from 'lucide-react';
import { Avatar, Button, DropdownMenu, buttonVariants } from '@/components/ui';
import { durationLabel, formatInr, formatTimeRange } from '@/lib/format';
import type { Booking } from '@/lib/types';
import { cn } from '@/lib/cn';
import { DateBadge, ModeIcon, StatusBadge } from './parts';

const JOIN_EARLY_MS = 10 * 60_000;

export function canJoin(b: Booking, now = Date.now()) {
  return (
    b.status === 'confirmed' &&
    now >= +new Date(b.startAt) - JOIN_EARLY_MS &&
    now < +new Date(b.endAt)
  );
}

export function BookingRow({
  booking: b,
  tz,
  variant,
  onView,
  onAccept,
  onDecline,
  onCancel,
  onComplete,
  busy,
  now,
}: {
  booking: Booking;
  tz: string;
  variant: 'request' | 'upcoming' | 'past';
  onView: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onCancel?: () => void;
  onComplete?: () => void;
  busy?: boolean;
  now: number;
}) {
  const expired = b.displayStatus === 'expired';
  const joinable = canJoin(b, now);

  return (
    <li className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <DateBadge date={b.startAt} tz={tz} />
        <Avatar name={b.guest.name} size="md" className="hidden sm:inline-flex" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-medium text-slate-900">{b.guest.name}</span>
            {b.guest.company && (
              <span className="truncate text-sm text-slate-500">· {b.guest.company}</span>
            )}
            {(variant === 'past' || expired) && <StatusBadge status={b.displayStatus} />}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
            <span className="tabular-nums">{formatTimeRange(b.startAt, b.endAt, tz)}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <ModeIcon mode={b.mode} /> {durationLabel(b.durationMin)}
            </span>
            <span aria-hidden>·</span>
            <span className="font-medium text-slate-700">
              {formatInr(b.priceInr, { free: true })}
            </span>
            <span className="hidden truncate text-slate-500 md:inline">· {b.title}</span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:justify-end">
        <Button variant="ghost" size="sm" onClick={onView}>
          View details
        </Button>
        {variant === 'request' && !expired && (
          <>
            <Button variant="secondary" size="sm" onClick={onDecline} disabled={busy}>
              Decline
            </Button>
            <Button size="sm" onClick={onAccept} disabled={busy}>
              Accept
            </Button>
          </>
        )}
        {variant === 'upcoming' && (
          <>
            {joinable ? (
              <Link
                href={`/dashboard/lobby/${b.id}`}
                className={buttonVariants({ size: 'sm', variant: 'accent' })}
              >
                Join
              </Link>
            ) : (
              <span
                className={cn(
                  buttonVariants({ size: 'sm', variant: 'secondary' }),
                  'pointer-events-none opacity-50',
                )}
                aria-disabled="true"
                title="You can join 10 minutes before the start"
              >
                Join
              </span>
            )}
            <DropdownMenu
              label={`More actions for call with ${b.guest.name}`}
              trigger={
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                  <MoreHorizontal className="h-4 w-4" />
                </span>
              }
              items={[
                { label: 'Cancel call', icon: Ban, danger: true, onSelect: () => onCancel?.() },
              ]}
            />
          </>
        )}
        {variant === 'past' && b.displayStatus === 'ended' && onComplete && (
          <Button variant="secondary" size="sm" onClick={onComplete} disabled={busy}>
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Mark completed
          </Button>
        )}
      </div>
    </li>
  );
}
