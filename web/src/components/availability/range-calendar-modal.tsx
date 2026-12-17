'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Input, Label, Modal } from '@/components/ui';
import { dateKey, formatDateRange } from '@/lib/format';
import { cn } from '@/lib/cn';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function monthDays(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday-first
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= count; d++) {
    cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return cells;
}

export function RangeCalendarModal({
  open,
  tz,
  onClose,
  onAdd,
}: {
  open: boolean;
  tz: string;
  onClose: () => void;
  onAdd: (range: { from: string; to: string; reason: string }) => void;
}) {
  const today = dateKey(new Date(), tz);
  const [ty, tm] = today.split('-').map(Number);
  const [view, setView] = useState({ y: ty, m: tm - 1 });
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const reset = () => {
    setStart(null);
    setEnd(null);
    setHover(null);
    setReason('');
    setView({ y: ty, m: tm - 1 });
  };
  const close = () => {
    reset();
    onClose();
  };

  const pick = (k: string) => {
    if (!start || end) {
      setStart(k);
      setEnd(null);
    } else if (k < start) {
      setStart(k);
    } else {
      setEnd(k);
    }
  };

  const rangeEnd = end ?? (start && hover && hover >= start ? hover : start);
  const inRange = (k: string) => !!start && !!rangeEnd && k >= start && k <= rangeEnd;
  const monthLabel = new Date(Date.UTC(view.y, view.m, 1)).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const canGoBack = view.y > ty || (view.y === ty && view.m > tm - 1);
  const shift = (n: number) =>
    setView((v) => {
      const d = new Date(Date.UTC(v.y, v.m + n, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });

  const submit = () => {
    if (!start) return;
    onAdd({ from: start, to: end ?? start, reason: reason.trim() });
    reset();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add unavailable days"
      description="Click a start date, then an end date. People won't be able to book you on these days."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!start}>
            Add unavailable days
          </Button>
        </>
      }
    >
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shift(-1)}
            disabled={!canGoBack}
            aria-label="Previous month"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-sm font-semibold text-slate-900" aria-live="polite">
            {monthLabel}
          </p>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Next month"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center" role="grid" aria-label={monthLabel}>
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1 text-xs font-medium text-slate-500" role="columnheader">
              {w}
            </div>
          ))}
          {monthDays(view.y, view.m).map((k, i) => {
            if (!k) return <div key={`pad-${i}`} />;
            const past = k < today;
            const selectedEdge = k === start || k === rangeEnd;
            const within = inRange(k);
            return (
              <div
                key={k}
                className={cn(
                  'py-0.5',
                  within && !selectedEdge && 'bg-slate-100',
                  k === start && rangeEnd && rangeEnd !== start && 'rounded-l-full bg-slate-100',
                  k === rangeEnd && start !== rangeEnd && 'rounded-r-full bg-slate-100',
                )}
              >
                <button
                  type="button"
                  disabled={past}
                  onClick={() => pick(k)}
                  onMouseEnter={() => setHover(k)}
                  aria-pressed={within}
                  aria-label={new Date(`${k}T12:00:00Z`).toLocaleDateString('en-GB', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'UTC',
                  })}
                  className={cn(
                    'mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm tabular-nums transition-colors',
                    past && 'cursor-not-allowed text-slate-300',
                    !past && !selectedEdge && 'text-slate-700 hover:bg-slate-200',
                    selectedEdge && 'bg-slate-900 font-semibold text-white',
                    k === today && !selectedEdge && 'font-semibold text-accent',
                  )}
                >
                  {Number(k.slice(8))}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-600" aria-live="polite">
        {start ? (
          <>
            Selected:{' '}
            <span className="font-medium text-slate-900">
              {formatDateRange(start, end ?? start)}
            </span>
            {!end && (
              <span className="text-slate-500"> · pick an end date or add a single day</span>
            )}
          </>
        ) : (
          'No dates selected'
        )}
      </p>
      <Label htmlFor="unavailable-reason" optional className="mt-4">
        Reason
      </Label>
      <Input
        id="unavailable-reason"
        value={reason}
        maxLength={60}
        placeholder="Travelling"
        onChange={(e) => setReason(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submit();
          }
        }}
      />
    </Modal>
  );
}
