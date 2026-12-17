import { DateTime } from 'luxon';
import { overlaps, toMinutes } from './time';

export const HORIZON_DAYS = 60;

export interface SlotRules {
  timezone: string;
  minNoticeHours: number;
  weekly: { day: number; enabled: boolean; slots: { start: string; end: string }[] }[];
  unavailable: { from: string; to: string }[];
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
 * Slots are generated in the creator's time zone from each weekday's ranges, stepping by the call
 * duration (a slot must fit fully inside its range). Unavailable dates, anything earlier than
 * now + minimum notice, anything beyond 60 days, and anything overlapping a requested or confirmed
 * booking are skipped.
 */
export function generateSlots(opts: {
  rules: SlotRules;
  durationMin: number;
  busy: Busy[];
  now: Date;
  windowStart: Date;
  windowEnd: Date;
}): Slot[] {
  const { rules, durationMin, busy, now } = opts;
  const tz = rules.timezone;
  const earliest = now.getTime() + rules.minNoticeHours * 3600_000;
  const latest = now.getTime() + HORIZON_DAYS * 86400_000;
  const from = Math.max(opts.windowStart.getTime(), earliest);
  const to = Math.min(opts.windowEnd.getTime(), latest);
  if (from >= to || durationMin <= 0) return [];

  const busyMs = busy.map((b) => [b.startAt.getTime(), b.endAt.getTime()] as const);
  const isBlocked = (isoDate: string) =>
    rules.unavailable.some((u) => isoDate >= u.from && isoDate <= u.to);

  const out: Slot[] = [];
  let day = DateTime.fromMillis(from, { zone: tz }).startOf('day');
  const lastDay = DateTime.fromMillis(to, { zone: tz }).startOf('day');

  while (day <= lastDay) {
    const iso = day.toISODate()!;
    const cfg = rules.weekly.find((d) => d.day === day.weekday - 1); // Luxon: Monday = 1
    if (cfg?.enabled && !isBlocked(iso)) {
      for (const range of cfg.slots) {
        const rangeStart = day.plus({ minutes: toMinutes(range.start) });
        const rangeEnd = day.plus({ minutes: toMinutes(range.end) });
        for (
          let s = rangeStart;
          s.plus({ minutes: durationMin }) <= rangeEnd;
          s = s.plus({ minutes: durationMin })
        ) {
          const start = s.toMillis();
          const end = s.plus({ minutes: durationMin }).toMillis();
          if (start < from || start >= to) continue;
          if (busyMs.some(([bs, be]) => overlaps(start, end, bs, be))) continue;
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
