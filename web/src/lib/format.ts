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
export function tzLabel(tz: string, at: DateInput = new Date()) {
  const name =
    parts(at, tz, { timeZoneName: 'short' }).find((x) => x.type === 'timeZoneName')?.value ?? tz;
  return tz === 'Asia/Kolkata' ? 'IST' : name;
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
