/**
 * Calendar-day arithmetic. A day is an integer: the number of days since 1970-01-01.
 * Working with whole days (never times) keeps the chart free of time zone and DST bugs.
 */

/** A calendar date: an ISO `YYYY-MM-DD` string (any time part is ignored) or a `Date` (its local date is used). */
export type DateInput = string | Date;

const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

function fromParts(year: number, monthIndex: number, date: number): number {
  const d = new Date(0);
  d.setUTCFullYear(year, monthIndex, date);
  return Math.round(d.getTime() / MS_PER_DAY);
}

// Plans repeat the same few hundred dates, and the tree is rebuilt on every edit:
// remember parsed strings (bounded, so odd inputs can't grow it forever).
const parsed = new Map<string, number | undefined>();
const PARSED_LIMIT = 20_000;

/** Converts a date input to a day number, or `undefined` if it is not a valid calendar date. */
export function toDay(input: DateInput): number | undefined {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return undefined;
    return fromParts(input.getFullYear(), input.getMonth(), input.getDate());
  }
  if (parsed.has(input)) return parsed.get(input);
  const day = parseIsoDay(input);
  if (parsed.size >= PARSED_LIMIT) parsed.clear();
  parsed.set(input, day);
  return day;
}

function parseIsoDay(input: string): number | undefined {
  const match = ISO_DATE.exec(input);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const date = Number(match[3]);
  const day = fromParts(year, month, date);
  const check = fromDay(day);
  if (check.getUTCMonth() !== month || check.getUTCDate() !== date) return undefined;
  return day;
}

/** The `Date` at UTC midnight of a day number. Format it with `timeZone: 'UTC'`. */
export function fromDay(day: number): Date {
  return new Date(day * MS_PER_DAY);
}

/** ISO `YYYY-MM-DD` string of a day number. */
export function formatIsoDay(day: number): string {
  return fromDay(day).toISOString().slice(0, 10);
}

/** Today's local calendar date as a day number. */
export function todayDay(): number {
  const now = new Date();
  return fromParts(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Day of the week: 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(day: number): number {
  // 1970-01-01 was a Thursday.
  return (((day + 4) % 7) + 7) % 7;
}

/** First day of the week containing `day`, with weeks starting on `weekStartsOn` (0 = Sunday). */
export function startOfWeek(day: number, weekStartsOn: number): number {
  return day - ((dayOfWeek(day) - weekStartsOn + 7) % 7);
}

/** First day of the month containing `day`. */
export function startOfMonth(day: number): number {
  const d = fromDay(day);
  return fromParts(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

/** First day of the month `months` months after the month containing `day`. */
export function addMonths(day: number, months: number): number {
  const d = fromDay(day);
  return fromParts(d.getUTCFullYear(), d.getUTCMonth() + months, 1);
}

/** Last day of the month containing `day`. */
export function endOfMonth(day: number): number {
  return addMonths(day, 1) - 1;
}

/** First day of the year containing `day`. */
export function startOfYear(day: number): number {
  return fromParts(fromDay(day).getUTCFullYear(), 0, 1);
}

/** ISO 8601 week number (weeks start on Monday, week 1 contains the first Thursday). */
export function isoWeek(day: number): number {
  const thursday = day + 3 - ((dayOfWeek(day) + 6) % 7);
  return Math.floor((thursday - startOfYear(thursday)) / 7) + 1;
}
