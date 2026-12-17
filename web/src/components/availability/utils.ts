import type { Availability, DayHours, TimeRange } from '@/lib/types';

export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
export const MIN_NOTICE_OPTIONS = [1, 2, 4, 12, 24];

/** "00:00" … "23:45" in 15 minute steps */
export const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
});

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const fromMin = (n: number) => {
  const c = Math.max(0, Math.min(23 * 60 + 45, n));
  return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
};

/** Per-day, per-range error messages: { [day]: { [rangeIndex]: message } } */
export type HourErrors = Record<number, Record<number, string>>;

export function validateWeekly(weekly: DayHours[]): HourErrors {
  const errors: HourErrors = {};
  for (const d of weekly) {
    if (!d.enabled) continue;
    const set = (i: number, msg: string) => {
      errors[d.day] = { ...(errors[d.day] ?? {}), [i]: errors[d.day]?.[i] ?? msg };
    };
    d.slots.forEach((s, i) => {
      if (toMin(s.end) <= toMin(s.start)) set(i, 'End time must be after start time');
    });
    const sorted = d.slots
      .map((s, i) => ({ ...s, i }))
      .sort((a, b) => toMin(a.start) - toMin(b.start));
    for (let k = 1; k < sorted.length; k++) {
      const prev = sorted[k - 1];
      const cur = sorted[k];
      if (toMin(cur.start) < toMin(prev.end) && toMin(prev.end) > toMin(prev.start))
        set(cur.i, 'Time ranges overlap');
    }
  }
  return errors;
}

export const hasErrors = (e: HourErrors) => Object.keys(e).length > 0;

/** Next range after the last one: starts where it ended, lasts an hour. */
export function nextRange(slots: TimeRange[]): TimeRange {
  if (slots.length === 0) return { start: '09:00', end: '17:00' };
  const last = [...slots].sort((a, b) => toMin(a.end) - toMin(b.end))[slots.length - 1];
  const start = Math.min(toMin(last.end) + 60, 22 * 60 + 45);
  return { start: fromMin(start), end: fromMin(start + 60) };
}

export const sameAvailability = (a: Availability, b: Availability) =>
  JSON.stringify(a) === JSON.stringify(b);
