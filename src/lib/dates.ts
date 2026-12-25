import type { Race } from './types';

const DAY = 864e5;

export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const iso = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
export const midnight = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate());
export const format = (d: Date, o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  d.toLocaleDateString('en-US', o);

/** Whole days until the race starts. Rounded so clock changes do not shift it. */
export const daysTo = (r: Race, now?: Date) => Math.round((+parse(r.start) - +midnight(now)) / DAY);
export const isPast = (r: Race, now?: Date) => parse(r.end || r.start) < midnight(now);

export function toGo(r: Race, now?: Date) {
  const n = daysTo(r, now);
  if (n > 1) return `${n} days to go`;
  if (n === 1) return 'Tomorrow';
  if (n === 0) return 'Today';
  return isPast(r, now) ? 'Race done' : 'Race weekend';
}

export function dateRange(r: Race) {
  const a = parse(r.start);
  if (!r.end) return format(a, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const b = parse(r.end);
  const end = a.getMonth() === b.getMonth() ? String(b.getDate()) : format(b);
  return `${format(a)} to ${end}, ${b.getFullYear()}`;
}

/** The Monday of the current week, as YYYY-MM-DD */
export function monday(now?: Date) {
  const d = midnight(now);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}

export function timeAgo(at: string, now = new Date()) {
  const m = Math.floor((+now - +new Date(at)) / 6e4);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 24 * 60) return `${Math.floor(m / 60)} h ago`;
  if (m < 7 * 24 * 60) return `${Math.floor(m / 1440)} d ago`;
  return format(new Date(at));
}
