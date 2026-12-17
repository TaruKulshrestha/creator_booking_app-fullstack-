'use client';
import { useState } from 'react';

import { Copy, Plus, Trash2 } from 'lucide-react';
import { Button, Checkbox, FieldError, Popover, Select } from '@/components/ui';
import { formatHHMM } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { DayHours, TimeRange } from '@/lib/types';
import { DAY_NAMES, TIME_OPTIONS, nextRange, type HourErrors } from './utils';

function TimeSelect({
  value,
  onChange,
  label,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  invalid?: boolean;
}) {
  return (
    <Select
      aria-label={label}
      value={value}
      invalid={invalid}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-[7.5rem] pr-8 text-sm"
    >
      {TIME_OPTIONS.map((t) => (
        <option key={t} value={t}>
          {formatHHMM(t)}
        </option>
      ))}
    </Select>
  );
}

function CopyHours({ from, onApply }: { from: number; onApply: (days: number[]) => void }) {
  const [selected, setSelected] = useState<number[]>([]);
  return (
    <Popover
      align="end"
      onOpenChange={(open) => !open && setSelected([])}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          aria-label={`Copy ${DAY_NAMES[from]} hours to other days`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <Copy className="h-4 w-4" />
        </button>
      )}
    >
      {(close) => (
        <div className="w-56 p-3" role="dialog" aria-label="Copy times to">
          <p className="text-sm font-medium text-slate-900">Copy times to…</p>
          <div className="mt-3 border-b border-slate-100 pb-2">
            <Checkbox
              id={`copy-${from}-all`}
              label="Select all days"
              checked={selected.length === 6}
              onChange={(e) =>
                setSelected(
                  e.target.checked ? DAY_NAMES.map((_, d) => d).filter((d) => d !== from) : [],
                )
              }
            />
          </div>
          <div className="mt-2 flex flex-col gap-2">
            {DAY_NAMES.map((name, day) =>
              day === from ? null : (
                <Checkbox
                  key={day}
                  id={`copy-${from}-${day}`}
                  label={name}
                  checked={selected.includes(day)}
                  onChange={(e) =>
                    setSelected((s) =>
                      e.target.checked ? [...s, day] : s.filter((d) => d !== day),
                    )
                  }
                />
              ),
            )}
          </div>
          <div className="mt-3">
            <Button
              size="sm"
              className="w-full"
              disabled={selected.length === 0}
              onClick={() => {
                onApply(selected);
                setSelected([]);
                close();
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      )}
    </Popover>
  );
}

export function WeeklyHours({
  weekly,
  errors,
  onChange,
}: {
  weekly: DayHours[];
  errors: HourErrors;
  onChange: (weekly: DayHours[]) => void;
}) {
  const update = (day: number, fn: (d: DayHours) => DayHours) =>
    onChange(weekly.map((d) => (d.day === day ? fn(d) : d)));
  const setSlot = (day: number, i: number, patch: Partial<TimeRange>) =>
    update(day, (d) => ({
      ...d,
      slots: d.slots.map((s, k) => (k === i ? { ...s, ...patch } : s)),
    }));

  const copy = (from: number, to: number[]) => {
    const src = weekly.find((d) => d.day === from)!;
    onChange(
      weekly.map((d) =>
        to.includes(d.day)
          ? {
              ...d,
              enabled: src.enabled && src.slots.length > 0,
              slots: src.slots.map((s) => ({ ...s })),
            }
          : d,
      ),
    );
  };

  return (
    <ul className="divide-y divide-slate-100">
      {weekly.map((d) => {
        const dayErrors = errors[d.day] ?? {};
        return (
          <li key={d.day} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
            <div className="flex h-9 w-36 shrink-0 items-center">
              <Checkbox
                id={`day-${d.day}`}
                checked={d.enabled}
                onChange={(e) =>
                  update(d.day, (x) => ({
                    ...x,
                    enabled: e.target.checked,
                    slots:
                      e.target.checked && x.slots.length === 0
                        ? [{ start: '09:00', end: '17:00' }]
                        : x.slots,
                  }))
                }
                label={<span className="font-medium text-slate-900">{DAY_NAMES[d.day]}</span>}
              />
            </div>

            <div className="flex-1">
              {!d.enabled ? (
                <p className="flex h-9 items-center text-sm text-slate-500">Unavailable</p>
              ) : (
                <div className="space-y-2">
                  {d.slots.map((s, i) => (
                    <div key={i}>
                      <div className="flex flex-wrap items-center gap-2">
                        <TimeSelect
                          label={`${DAY_NAMES[d.day]} range ${i + 1} start`}
                          value={s.start}
                          invalid={!!dayErrors[i]}
                          onChange={(v) => setSlot(d.day, i, { start: v })}
                        />
                        <span className="text-slate-500" aria-hidden>
                          –
                        </span>
                        <TimeSelect
                          label={`${DAY_NAMES[d.day]} range ${i + 1} end`}
                          value={s.end}
                          invalid={!!dayErrors[i]}
                          onChange={(v) => setSlot(d.day, i, { end: v })}
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${DAY_NAMES[d.day]} range ${i + 1}`}
                          onClick={() =>
                            update(d.day, (x) => {
                              const slots = x.slots.filter((_, k) => k !== i);
                              return { ...x, slots, enabled: slots.length > 0 };
                            })
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <FieldError className="mt-1">{dayErrors[i]}</FieldError>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={cn('flex shrink-0 gap-1 sm:justify-end')}>
              <button
                type="button"
                aria-label={`Add a time range to ${DAY_NAMES[d.day]}`}
                onClick={() =>
                  update(d.day, (x) => ({
                    ...x,
                    enabled: true,
                    slots: [...x.slots, nextRange(x.slots)],
                  }))
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <Plus className="h-4 w-4" />
              </button>
              <CopyHours from={d.day} onApply={(to) => copy(d.day, to)} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
