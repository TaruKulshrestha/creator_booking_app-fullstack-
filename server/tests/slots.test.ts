import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import { dayWindow, generateSlots, type SlotRules } from '../src/lib/slots';

const TZ = 'Asia/Kolkata';
// Monday 1 March 2027, 08:00 IST
const NOW = DateTime.fromISO('2027-03-01T08:00', { zone: TZ }).toJSDate();

const BASE_RULES: SlotRules['rules'] = {
  minNoticeHours: 4,
  bookingWindowDays: 60,
  bufferBeforeMin: 0,
  bufferAfterMin: 0,
  maxCallsPerDay: null,
  slotIntervalMin: null,
};

const rules = (
  over: Partial<Omit<SlotRules, 'rules'>> = {},
  ruleOver: Partial<SlotRules['rules']> = {},
): SlotRules => ({
  timezone: TZ,
  rules: { ...BASE_RULES, ...ruleOver },
  weekly: Array.from({ length: 7 }, (_, day) => ({
    day,
    enabled: day < 5,
    slots: day < 5 ? [{ start: '10:00', end: '13:00' }] : [],
  })),
  unavailable: [],
  ...over,
});

const times = (slots: { startAt: Date }[], tz = TZ) =>
  slots.map((s) => DateTime.fromJSDate(s.startAt).setZone(tz).toFormat('HH:mm'));

function slotsOn(
  date: string,
  opts: {
    r?: SlotRules;
    duration?: number;
    busy?: { startAt: Date; endAt: Date }[];
    tz?: string;
  } = {},
) {
  const w = dayWindow(date, opts.tz ?? TZ);
  return generateSlots({
    rules: opts.r ?? rules(),
    durationMin: opts.duration ?? 30,
    busy: opts.busy ?? [],
    now: NOW,
    windowStart: w.start,
    windowEnd: w.end,
  });
}

describe('slot engine', () => {
  it('keeps local hours across a daylight saving change', () => {
    const ny = rules({ timezone: 'America/New_York' });
    // US clocks move forward on Sunday 14 March 2027
    const before = slotsOn('2027-03-08', { r: ny, tz: 'America/New_York' });
    const after = slotsOn('2027-03-15', { r: ny, tz: 'America/New_York' });
    expect(times(before, 'America/New_York')[0]).toBe('10:00');
    expect(times(after, 'America/New_York')[0]).toBe('10:00');
    expect(before[0].startAt.toISOString()).toBe('2027-03-08T15:00:00.000Z');
    expect(after[0].startAt.toISOString()).toBe('2027-03-15T14:00:00.000Z');
  });

  it('steps by the call duration inside each range', () => {
    expect(times(slotsOn('2027-03-03'))).toEqual([
      '10:00',
      '10:30',
      '11:00',
      '11:30',
      '12:00',
      '12:30',
    ]);
    // 45 minute calls must fit fully: 10:00, 10:45, 11:30, 12:15 (ends 13:00)
    expect(times(slotsOn('2027-03-03', { duration: 45 }))).toEqual([
      '10:00',
      '10:45',
      '11:30',
      '12:15',
    ]);
  });

  it('respects minimum notice', () => {
    // now 08:00 + 4h notice → nothing before 12:00 today
    expect(times(slotsOn('2027-03-01'))).toEqual(['12:00', '12:30']);
    expect(times(slotsOn('2027-03-01', { r: rules({}, { minNoticeHours: 24 }) }))).toEqual([]);
  });

  it('skips disabled weekdays and unavailable date ranges', () => {
    expect(slotsOn('2027-03-06')).toEqual([]); // Saturday
    const r = rules({ unavailable: [{ from: '2027-03-02', to: '2027-03-03' }] });
    expect(slotsOn('2027-03-02', { r })).toEqual([]);
    expect(slotsOn('2027-03-03', { r })).toEqual([]);
    expect(slotsOn('2027-03-04', { r })).toHaveLength(6);
  });

  it('skips slots overlapping requested or confirmed bookings', () => {
    const busy = [
      {
        startAt: DateTime.fromISO('2027-03-03T10:45', { zone: TZ }).toJSDate(),
        endAt: DateTime.fromISO('2027-03-03T11:15', { zone: TZ }).toJSDate(),
      },
    ];
    // 10:30–11:00 and 11:00–11:30 both overlap 10:45–11:15
    expect(times(slotsOn('2027-03-03', { busy }))).toEqual(['10:00', '11:30', '12:00', '12:30']);
  });

  it('supports multiple ranges per day', () => {
    const r = rules({
      weekly: rules().weekly.map((d) =>
        d.day === 2
          ? {
              ...d,
              slots: [
                { start: '14:00', end: '15:00' },
                { start: '10:00', end: '11:00' },
              ],
            }
          : d,
      ),
    });
    expect(times(slotsOn('2027-03-03', { r }))).toEqual(['10:00', '10:30', '14:00', '14:30']);
  });

  it('only offers the next 60 days', () => {
    expect(slotsOn('2027-04-28')).toHaveLength(6); // day 58
    expect(slotsOn('2027-05-05')).toEqual([]); // day 65
  });

  it("returns the creator's slots that fall on the visitor's calendar day", () => {
    // 10:00–13:00 IST = 04:30–07:30 London (GMT)
    const london = slotsOn('2027-03-03', { tz: 'Europe/London' });
    expect(times(london, 'Europe/London')).toEqual([
      '04:30',
      '05:00',
      '05:30',
      '06:00',
      '06:30',
      '07:00',
    ]);
    // For a visitor in Los Angeles, Wednesday IST morning is still Tuesday evening
    const la = slotsOn('2027-03-02', { tz: 'America/Los_Angeles' });
    expect(times(la, 'America/Los_Angeles')[0]).toBe('20:30');
  });
});
