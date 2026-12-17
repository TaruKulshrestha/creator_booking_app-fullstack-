'use client';

import Link from 'next/link';
import { CalendarDays, Clock, IndianRupee, Mail, MessageSquareQuote } from 'lucide-react';
import { Avatar, Drawer, buttonVariants } from '@/components/ui';
import { durationLabel, formatDay, formatInr, formatSlot, formatTime } from '@/lib/format';
import type { Booking } from '@/lib/types';
import { DECLINE_REASONS, ModeIcon, StatusBadge } from './parts';
import { canJoin } from './booking-row';

const HISTORY_LABEL: Record<string, string> = {
  requested: 'Request restored',
  confirmed: 'Accepted',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <div className="mt-0.5 text-sm text-slate-800">{children}</div>
      </div>
    </div>
  );
}

export function BookingDrawer({
  booking,
  tz,
  onClose,
}: {
  booking: Booking | null;
  tz: string;
  onClose: () => void;
}) {
  const b = booking;
  return (
    <Drawer open={!!b} onClose={onClose} title="Booking details">
      {b && (
        <div className="space-y-6 p-5">
          <div className="flex items-center gap-3">
            <Avatar name={b.guest.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold text-slate-900">{b.guest.name}</p>
              {b.guest.company && (
                <p className="truncate text-sm text-slate-500">{b.guest.company}</p>
              )}
            </div>
            <div className="ml-auto">
              <StatusBadge status={b.displayStatus} />
            </div>
          </div>

          {canJoin(b) && (
            <Link
              href={`/dashboard/lobby/${b.id}`}
              className={buttonVariants({ variant: 'accent', className: 'w-full' })}
            >
              Open lobby
            </Link>
          )}

          <div className="space-y-4 rounded-xl border border-slate-200 p-4">
            <Row icon={CalendarDays} label="When">
              {formatSlot(b.startAt, b.endAt, tz)}
            </Row>
            <Row icon={Clock} label="Call">
              <span className="inline-flex items-center gap-1.5">
                {b.title} · <ModeIcon mode={b.mode} /> {b.mode === 'video' ? 'Video' : 'Voice'} ·{' '}
                {durationLabel(b.durationMin)}
              </span>
            </Row>
            <Row icon={IndianRupee} label="Price">
              {formatInr(b.priceInr, { free: true })}
            </Row>
            <Row icon={Mail} label="Guest email">
              <a href={`mailto:${b.guest.email}`} className="break-all text-accent hover:underline">
                {b.guest.email}
              </a>
            </Row>
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <MessageSquareQuote className="h-4 w-4 text-slate-500" aria-hidden /> Note from{' '}
              {b.guest.name.split(' ')[0]}
            </p>
            <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
              {b.guest.note || 'No note.'}
            </p>
          </div>

          {b.status === 'declined' && (
            <div className="rounded-xl border border-red-100 bg-red-50/50 p-4 text-sm">
              <p className="font-medium text-red-800">
                Declined:{' '}
                {DECLINE_REASONS.find((r) => r.value === b.declineReason)?.label ?? 'Other'}
              </p>
              {b.declineNote && <p className="mt-1 text-red-700">“{b.declineNote}”</p>}
            </div>
          )}
          {b.status === 'cancelled' && b.cancelReason && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <p className="font-medium text-slate-800">
                {b.cancelledBy === 'guest'
                  ? `Cancelled by ${b.guest.name.split(' ')[0]}`
                  : 'Cancelled'}
              </p>
              <p className="mt-1 text-slate-600">“{b.cancelReason}”</p>
            </div>
          )}

          <div>
            <p className="text-sm font-medium text-slate-900">Status history</p>
            <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
              <li className="relative">
                <span
                  className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-300"
                  aria-hidden
                />
                <p className="text-sm text-slate-800">Requested</p>
                <p className="text-xs text-slate-500">
                  Booked on {formatDay(b.createdAt, tz)} · {formatTime(b.createdAt, tz)}
                </p>
              </li>
              {b.history.map((h, i) => (
                <li key={i} className="relative">
                  <span
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-900"
                    aria-hidden
                  />
                  <p className="text-sm text-slate-800">{HISTORY_LABEL[h.status] ?? h.status}</p>
                  <p className="text-xs text-slate-500">
                    {formatDay(h.at, tz)} · {formatTime(h.at, tz)}
                    {h.note && h.status !== 'declined' ? ` · ${h.note}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Drawer>
  );
}
