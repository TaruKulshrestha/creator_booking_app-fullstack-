export const DEFAULT_TZ = 'Asia/Kolkata';

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 1500 → "₹1,500", 0 → "Free" (when free=true) */
export function formatInr(amount: number, { free = false }: { free?: boolean } = {}) {
  if (free && amount === 0) return 'Free';
  return `₹${inr.format(amount)}`;
}

type DateInput = Date | string | number;
const toDate = (d: DateInput) => (d instanceof Date ? d : new Date(d));

function parts(d: DateInput, tz: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...opts }).formatToParts(toDate(d));
}

/** "Fri, 19 Dec" */
export function formatDay(d: DateInput, tz = DEFAULT_TZ) {
  const p = parts(d, tz, { weekday: 'short', day: 'numeric', month: 'short' });
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${get('weekday')}, ${get('day')} ${get('month')}`;
}

/** "4:00 PM" */
export function formatTime(d: DateInput, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(toDate(d));
}

/** "4:00 – 4:30 PM" (drops the first AM/PM when both match) */
export function formatTimeRange(start: DateInput, end: DateInput, tz = DEFAULT_TZ) {
  const a = formatTime(start, tz);
  const b = formatTime(end, tz);
  const [aTime, aPeriod] = a.split(' ');
  const [, bPeriod] = b.split(' ');
  return aPeriod === bPeriod ? `${aTime} – ${b}` : `${a} – ${b}`;
}

/** "Fri, 19 Dec · 4:00 – 4:30 PM" */
export function formatSlot(start: DateInput, end: DateInput, tz = DEFAULT_TZ) {
  return `${formatDay(start, tz)} · ${formatTimeRange(start, end, tz)}`;
}

/** Short time zone label for a zone, e.g. "IST" or "GMT+5:30" */
const IST_ZONES = new Set(['Asia/Kolkata', 'Asia/Calcutta']);

export function tzLabel(tz: string, at: DateInput = new Date()) {
  if (IST_ZONES.has(tz)) return 'IST';
  // en-US gives familiar abbreviations (PST, EST) where they exist
  return (
    new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' })
      .formatToParts(toDate(at))
      .find((x) => x.type === 'timeZoneName')?.value ?? tz
  );
}

/** "a***@gmail.com" */
export function maskEmail(email: string) {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  return `${user[0] ?? ''}***@${domain}`;
}

/** "+919876543210" → "+91 98765 43210" */
export function formatPhone(e164: string) {
  const m = e164.match(/^\+91(\d{5})(\d{5})$/);
  if (m) return `+91 ${m[1]} ${m[2]}`;
  return e164;
}

/** "2026-12-19" for the calendar day of `d` in `tz` */
export function dateKey(d: DateInput, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(toDate(d));
}

/** Add days to a YYYY-MM-DD key (calendar arithmetic, time zone independent) */
export function addDaysKey(key: string, days: number) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** "Today", "Tomorrow" or "Fri, 19 Dec" */
export function relativeDayLabel(d: DateInput, tz = DEFAULT_TZ) {
  const key = dateKey(d, tz);
  const today = dateKey(new Date(), tz);
  if (key === today) return 'Today';
  if (key === addDaysKey(today, 1)) return 'Tomorrow';
  if (key === addDaysKey(today, -1)) return 'Yesterday';
  return formatDay(d, tz);
}

export function weekdayShort(d: DateInput, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' })
    .format(toDate(d))
    .toUpperCase();
}

export function dayOfMonth(d: DateInput, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, day: 'numeric' }).format(toDate(d));
}

export function hourIn(tz = DEFAULT_TZ, d: DateInput = new Date()) {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(
      toDate(d),
    ),
  );
}

export function greeting(tz = DEFAULT_TZ) {
  const h = hourIn(tz);
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "10:00" → "10:00 AM" */
export function formatHHMM(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

/** Full date for a YYYY-MM-DD key, e.g. "Fri, 19 Dec" */
export function formatDateKey(key: string) {
  return formatDay(`${key}T12:00:00Z`, 'UTC');
}

/** "15–18 Dec", "30 Dec – 2 Jan", or "19 Dec" */
export function formatDateRange(from: string, to: string) {
  const f = new Date(`${from}T12:00:00Z`);
  const t = new Date(`${to}T12:00:00Z`);
  const day = (d: Date) => d.getUTCDate();
  const mon = (d: Date) => d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  if (from === to) return `${day(f)} ${mon(f)}`;
  if (f.getUTCMonth() === t.getUTCMonth() && f.getUTCFullYear() === t.getUTCFullYear()) {
    return `${day(f)}–${day(t)} ${mon(t)}`;
  }
  return `${day(f)} ${mon(f)} – ${day(t)} ${mon(t)}`;
}

export function durationLabel(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}
