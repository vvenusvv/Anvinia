// Date helpers that work on plain ISO dates ("YYYY-MM-DD") so that
// calculations are independent of the server's timezone.

export type ISODate = string;

/** Today's date in the given IANA timezone. */
export function todayIn(tz: string, now: Date = new Date()): ISODate {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function parse(d: ISODate): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

export function fmt(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: ISODate, n: number): ISODate {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fmt(x);
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

/** Add months, clamping the day to the end of the target month (Jan 31 + 1 → Feb 28/29). */
export function addMonths(d: ISODate, n: number, day?: number): ISODate {
  const x = parse(d);
  const target = x.getUTCMonth() + n;
  const y = x.getUTCFullYear() + Math.floor(target / 12);
  const m = ((target % 12) + 12) % 12;
  const wanted = day ?? x.getUTCDate();
  return fmt(new Date(Date.UTC(y, m, Math.min(wanted, daysInMonth(y, m)))));
}

export function dayOfWeek(d: ISODate): number {
  return parse(d).getUTCDay();
}

export function monthStart(d: ISODate): ISODate {
  return d.slice(0, 8) + "01";
}

export function monthEnd(d: ISODate): ISODate {
  const x = parse(d);
  return fmt(new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)));
}

/** Whole calendar months from a to b (by year/month only). */
export function monthDiff(a: ISODate, b: ISODate): number {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by - ay) * 12 + (bm - am);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
}

/** HH:MM an hour before `hhmm`, never earlier than 00:00 (so it stays on the same day). */
export function hourBefore(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const t = Math.max(0, h * 60 + m - 60);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** ISO-8601 week key, e.g. "2026-W47" (the week belongs to the year of its Thursday). */
export function isoWeek(d: ISODate): string {
  const thursday = addDays(d, 3 - ((dayOfWeek(d) + 6) % 7));
  const week = Math.floor(daysBetween(thursday.slice(0, 4) + "-01-01", thursday) / 7) + 1;
  return `${thursday.slice(0, 4)}-W${String(week).padStart(2, "0")}`;
}

/** HH:MM rounded down to a quarter hour, so a time between ticks still fires; invalid → "09:00". */
export function quarterHour(hhmm: string): string {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return "09:00";
  return `${m[1]}:${String(Math.floor(Number(m[2]) / 15) * 15).padStart(2, "0")}`;
}

/** Weekly trends run on the chosen weekday once the local time reaches the chosen time. */
export function trendsDue(s: { trendsDay: number; trendsTime: string; trendsFeeds: string[] }, today: ISODate, hhmm: string): boolean {
  return s.trendsFeeds.length > 0 && dayOfWeek(today) === s.trendsDay && hhmm >= s.trendsTime;
}
