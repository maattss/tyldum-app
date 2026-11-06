import { intlLocale, type Locale } from "../../../lib/i18n/locale.js";

/**
 * A calendar month, the unit everything in the budget is recorded against.
 *
 * `month` is 1-12, as a person writes it, not the 0-11 that `Date` uses.
 */
export type YearMonth = { year: number; month: number };

/**
 * The time zone "this month" is judged in.
 *
 * Vercel Functions run in UTC, so without this the month would turn over at 01:00 or
 * 02:00 Oslo time, and a value saved just after midnight on the 1st would land in the
 * month before.
 */
export const APP_TIME_ZONE = "Europe/Oslo";

/**
 * A sortable integer for a month: 2026-08 becomes 202608.
 *
 * Comparing year and month separately gets year boundaries backwards (December 2025
 * has the larger month but is the earlier date); one integer cannot.
 */
export function monthKey({ year, month }: YearMonth): number {
  return year * 100 + month;
}

/**
 * Whether a year and month pair names a month a person could mean.
 *
 * The year bounds are deliberately loose. They reject nonsense from the address bar;
 * they do not decide how far back someone may record history.
 */
export function isRealMonth({ year, month }: YearMonth): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    month >= 1 &&
    month <= 12 &&
    year >= 1900 &&
    year <= 2200
  );
}

/**
 * The month `count` months after (or, negative, before) the given one.
 */
export function addMonths({ year, month }: YearMonth, count: number): YearMonth {
  const index = year * 12 + (month - 1) + count;

  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/**
 * The month it currently is in the app's time zone.
 */
export function currentYearMonth(now: Date = new Date()): YearMonth {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);

  const part = (type: "year" | "month"): number =>
    Number(parts.find((candidate) => candidate.type === type)?.value);

  return { year: part("year"), month: part("month") };
}

/** Today's date in the app's time zone, as YYYY-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE }).format(now);
}

/**
 * The `count` months ending at `end`, oldest first, for charting.
 */
export function monthWindow(end: YearMonth, count: number): YearMonth[] {
  return Array.from({ length: count }, (_, index) => addMonths(end, index - (count - 1)));
}

/**
 * A month as a heading: "October 2026", or "Oktober 2026" in Norwegian.
 *
 * Norwegian writes month names in lower case; a heading starts with a capital either way.
 */
export function monthLabel({ year, month }: YearMonth, locale: Locale): string {
  const label = new Intl.DateTimeFormat(intlLocale(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(Date.UTC(year, month - 1, 1));

  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** A month's name alone, "oktober". */
export function monthName(at: YearMonth, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: "long", timeZone: "UTC" }).format(
    Date.UTC(at.year, at.month - 1, 15),
  );
}
