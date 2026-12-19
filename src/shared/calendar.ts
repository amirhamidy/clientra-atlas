export const DAY = 86_400_000;
export const months = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];
export const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const zone = 'Asia/Tehran';
const parts = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric',
});
const iranDay = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
  timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric',
});
function split(format: Intl.DateTimeFormat, time: number) {
  const fields = format.formatToParts(time);
  const part = (key: string) => Number(fields.find((f) => f.type === key)?.value);
  return { year: part('year'), month: part('month'), day: part('day') };
}
export function todayInIran() {
  const { year, month, day } = split(iranDay, Date.now());
  return Date.UTC(year, month - 1, day);
}
export const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);
export function validDay(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && isoDay(time) === value;
}
export const solarDate = (time: number) => split(parts, time);
export const weekday = (time: number) => (new Date(time).getUTCDay() + 1) % 7;

// April 1 is inside Farvardin, May 1 inside Ordibehesht, etc. Ask Intl for
// the day at that anchor, then step back to day one. Date.UTC also handles
// month 0/13 for navigation. Adjacent starts account for leap-year Esfand.
function monthStart(year: number, month: number) {
  const anchor = Date.UTC(year + 621, month + 2, 1);
  return anchor - (solarDate(anchor).day - 1) * DAY;
}
export function solarMonth(year: number, month: number) {
  const start = monthStart(year, month);
  const length = (monthStart(year, month + 1) - start) / DAY;
  return { start, length, offset: weekday(start) };
}

const persian = 'fa-IR-u-ca-persian-nu-arabext';
const dateOptions = { year: 'numeric', month: 'long', day: 'numeric' } as const;
const dayLabel = new Intl.DateTimeFormat(persian, { ...dateOptions, timeZone: 'UTC' });
const todayLabel = new Intl.DateTimeFormat(persian, { ...dateOptions, weekday: 'long', timeZone: zone });
const timeOptions = { ...dateOptions, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
const iranTime = new Intl.DateTimeFormat(persian, { ...timeOptions, timeZone: zone });
const localTime = new Intl.DateTimeFormat(persian, { ...timeOptions, timeZone: 'UTC' });
export const todayText = () => todayLabel.format(new Date());
export function dateText(value: string) {
  if (value.length === 10) return validDay(value) ? dayLabel.format(Date.parse(value)) : '—';
  // Preserve the wall clock if the API supplies no offset. Convert actual instants to Iran time.
  const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const time = Date.parse(zoned ? value : value + 'Z');
  return Number.isFinite(time) ? (zoned ? iranTime : localTime).format(time) : '—';
}
