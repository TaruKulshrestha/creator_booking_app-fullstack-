import type { Availability, BookingRules, CallType, DayHours, TimeRange } from '@/lib/types';

export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
export const RULE_OPTIONS = {
  minNoticeHours: [0, 1, 2, 4, 12, 24, 48],
  bookingWindowDays: [7, 14, 30, 60, 90],
  bufferMin: [0, 5, 10, 15, 30],
  slotIntervalMin: [15, 30, 60],
  cancelCutoffHours: [1, 2, 6, 12, 24, 48],
};

export const hoursLabel = (h: number) => (h === 0 ? 'No notice' : `${h} hour${h === 1 ? '' : 's'}`);

/** Errors keyed by rule name, e.g. { bufferAfterMin: "…" } */
export type RuleErrors = Partial<Record<keyof BookingRules, string>>;

export function validateRules(
  rules: BookingRules,
  weekly: DayHours[],
  callTypes: Pick<CallType, 'title' | 'durationMin' | 'active'>[],
): RuleErrors {
  const e: RuleErrors = {};
  if (rules.minNoticeHours >= rules.bookingWindowDays * 24)
    e.minNoticeHours = 'Minimum notice must be shorter than the booking window';
  if (
    rules.maxCallsPerDay != null &&
    (!Number.isInteger(rules.maxCallsPerDay) ||
      rules.maxCallsPerDay < 1 ||
      rules.maxCallsPerDay > 20)
  )
    e.maxCallsPerDay = 'Enter a number from 1 to 20';
  if (
    !Number.isInteger(rules.noteMinLength) ||
    rules.noteMinLength < 0 ||
    rules.noteMinLength > 200
  )
    e.noteMinLength = 'Enter a number from 0 to 200';

  let longest = 0;
  for (const d of weekly) {
    if (!d.enabled) continue;
    for (const s of d.slots) longest = Math.max(longest, toMin(s.end) - toMin(s.start));
  }
  const buffers = rules.bufferBeforeMin + rules.bufferAfterMin;
  const tooLong = callTypes
    .filter((c) => c.active && c.durationMin + buffers > longest)
    .sort((a, b) => b.durationMin - a.durationMin)[0];
  if (tooLong && weekly.some((d) => d.enabled)) {
    e.bufferAfterMin = `"${tooLong.title}" (${tooLong.durationMin} min) plus ${buffers} min of buffers doesn't fit in any of your weekly hours`;
  }
  return e;
}

/** "People can book 2 hours to 30 days ahead, with 10 min after each call, up to 5 calls a day." */
export function rulesSummary(r: BookingRules) {
  const notice =
    r.minNoticeHours === 0
      ? `People can book up to ${r.bookingWindowDays} days ahead`
      : `People can book ${hoursLabel(r.minNoticeHours)} to ${r.bookingWindowDays} days ahead`;
  const buffers = [
    r.bufferBeforeMin ? `${r.bufferBeforeMin} min before` : '',
    r.bufferAfterMin ? `${r.bufferAfterMin} min after` : '',
  ].filter(Boolean);
  const parts = [notice];
  if (buffers.length) parts.push(`with ${buffers.join(' and ')} each call`);
  if (r.maxCallsPerDay)
    parts.push(`up to ${r.maxCallsPerDay} call${r.maxCallsPerDay === 1 ? '' : 's'} a day`);
  return `${parts.join(', ')}.`;
}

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
