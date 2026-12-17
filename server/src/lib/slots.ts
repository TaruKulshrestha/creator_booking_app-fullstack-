import { DateTime } from 'luxon';
import { overlaps, toMinutes } from './time';

/** Hard upper bound for any booking window (the largest allowed setting) */
export const HORIZON_DAYS = 90;

export interface BookingRules {
  minNoticeHours: number;
  bookingWindowDays: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  /** null = no limit */
  maxCallsPerDay: number | null;
  /** null = same as the call duration */
  slotIntervalMin: number | null;
  autoAccept: boolean;
  cancelCutoffHours: number;
  requireCompany: boolean;
  requireNote: boolean;
  noteMinLength: number;
}

export const DEFAULT_RULES: BookingRules = {
  minNoticeHours: 2,
  bookingWindowDays: 30,
  bufferBeforeMin: 0,
  bufferAfterMin: 10,
  maxCallsPerDay: null,
  slotIntervalMin: null,
  autoAccept: false,
  cancelCutoffHours: 24,
  requireCompany: false,
  requireNote: true,
  noteMinLength: 20,
};

export interface SlotRules {
  timezone: string;
  weekly: { day: number; enabled: boolean; slots: { start: string; end: string }[] }[];
  unavailable: { from: string; to: string }[];
  rules: Pick<
    BookingRules,
    | 'minNoticeHours'
    | 'bookingWindowDays'
    | 'bufferBeforeMin'
    | 'bufferAfterMin'
    | 'maxCallsPerDay'
    | 'slotIntervalMin'
  >;
}

export interface Busy {
  startAt: Date;
  endAt: Date;
}

export interface Slot {
  startAt: Date;
  endAt: Date;
}

/**
 * Bookable slots whose start falls in [windowStart, windowEnd).
 *
 * 1. Each weekday's enabled ranges in the creator's time zone.
 * 2. Step by the slot interval (or the call duration), keeping slots that fully fit in a range.
 * 3. Skip unavailable dates.
 * 4. Skip slots before now + minimum notice or after now + booking window.
 * 5. Skip slots that clash with a requested or confirmed booking, counting the buffers: a call
 *    needs `bufferBeforeMin` free before it and `bufferAfterMin` free after it, for both the new
 *    slot and every existing booking.
 * 6. A day that already has `maxCallsPerDay` bookings offers nothing.
 *
 * `busy` must cover every creator-day touched by the window (callers fetch a little extra).
 */
export function generateSlots(opts: {
  rules: SlotRules;
  durationMin: number;
  busy: Busy[];
  now: Date;
  windowStart: Date;
  windowEnd: Date;
}): Slot[] {
  const { rules: avail, durationMin, busy, now } = opts;
  const r = avail.rules;
  const tz = avail.timezone;
  const step = r.slotIntervalMin || durationMin;
  const before = r.bufferBeforeMin * 60_000;
  const after = r.bufferAfterMin * 60_000;
  const earliest = now.getTime() + r.minNoticeHours * 3600_000;
  const latest = now.getTime() + Math.min(r.bookingWindowDays, HORIZON_DAYS) * 86400_000;
  const from = Math.max(opts.windowStart.getTime(), earliest);
  const to = Math.min(opts.windowEnd.getTime(), latest + 1);
  if (from >= to || durationMin <= 0 || step <= 0) return [];

  const busyMs = busy.map((b) => [b.startAt.getTime(), b.endAt.getTime()] as const);
  const clashes = (s: number, e: number) =>
    busyMs.some(
      ([bs, be]) =>
        overlaps(s - before, e + after, bs, be) || overlaps(s, e, bs - before, be + after),
    );
  const isBlocked = (isoDate: string) =>
    avail.unavailable.some((u) => isoDate >= u.from && isoDate <= u.to);

  // Bookings per creator-day, for the daily cap
  const perDay = new Map<string, number>();
  if (r.maxCallsPerDay != null) {
    for (const b of busy) {
      const k = DateTime.fromJSDate(b.startAt).setZone(tz).toISODate()!;
      perDay.set(k, (perDay.get(k) ?? 0) + 1);
    }
  }

  const out: Slot[] = [];
  let day = DateTime.fromMillis(from, { zone: tz }).startOf('day');
  const lastDay = DateTime.fromMillis(to, { zone: tz }).startOf('day');

  while (day <= lastDay) {
    const iso = day.toISODate()!;
    const cfg = avail.weekly.find((d) => d.day === day.weekday - 1); // Luxon: Monday = 1
    const full = r.maxCallsPerDay != null && (perDay.get(iso) ?? 0) >= r.maxCallsPerDay;
    if (cfg?.enabled && !isBlocked(iso) && !full) {
      for (const range of cfg.slots) {
        const rangeStart = day.plus({ minutes: toMinutes(range.start) });
        const rangeEnd = day.plus({ minutes: toMinutes(range.end) });
        for (
          let s = rangeStart;
          s.plus({ minutes: durationMin }) <= rangeEnd;
          s = s.plus({ minutes: step })
        ) {
          const start = s.toMillis();
          const end = s.plus({ minutes: durationMin }).toMillis();
          if (start < from || start >= to || start > latest) continue;
          if (clashes(start, end)) continue;
          out.push({ startAt: new Date(start), endAt: new Date(end) });
        }
      }
    }
    day = day.plus({ days: 1 });
  }
  return out.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

/** [start, end) of a calendar day in a time zone */
export function dayWindow(isoDate: string, tz: string) {
  const start = DateTime.fromISO(isoDate, { zone: tz }).startOf('day');
  return { start: start.toJSDate(), end: start.plus({ days: 1 }).toJSDate() };
}

/** Longest enabled weekly range, in minutes */
export function longestRangeMin(weekly: SlotRules['weekly']) {
  let max = 0;
  for (const d of weekly) {
    if (!d.enabled) continue;
    for (const s of d.slots) max = Math.max(max, toMinutes(s.end) - toMinutes(s.start));
  }
  return max;
}
