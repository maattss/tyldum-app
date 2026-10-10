/**
 * Calendar arithmetic for programs, on plain `YYYY-MM-DD` strings.
 *
 * Only a program's start date is stored; every week's and workout's date is derived from
 * it, so the calendar cannot disagree with itself. All arithmetic is in UTC, which keeps
 * it free of timezone drift: a local-midnight Date in Norway is the previous day in UTC,
 * so round-tripping a program date through one would move every workout a day early.
 */

export type IsoDate = string;

const MS_PER_DAY = 86_400_000;

function toUtcMs(iso: IsoDate): number {
  const [year = 1970, month = 1, day = 1] = iso.split("-").map(Number);

  return Date.UTC(year, month - 1, day);
}

function fromUtcMs(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** A Date's local calendar day: what "today" means to the person holding the phone. */
export function toIsoDate(date: Date): IsoDate {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/** Local midnight of a day, for display with Intl only. */
export function fromIsoDate(iso: IsoDate): Date {
  const [year = 1970, month = 1, day = 1] = iso.split("-").map(Number);

  return new Date(year, month - 1, day);
}

export function today(): IsoDate {
  return toIsoDate(new Date());
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  return fromUtcMs(toUtcMs(iso) + days * MS_PER_DAY);
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

/** The Monday of week N, counting the program's start as the Monday of week 1. */
export function weekStartDate(programStart: IsoDate, weekNumber: number): IsoDate {
  return addDays(programStart, (weekNumber - 1) * 7);
}

export function weekEndDate(programStart: IsoDate, weekNumber: number): IsoDate {
  return addDays(weekStartDate(programStart, weekNumber), 6);
}

/** A workout's date from its week and ISO day (1 = Monday .. 7 = Sunday). */
export function workoutDate(programStart: IsoDate, weekNumber: number, dayOfWeek: number): IsoDate {
  return addDays(weekStartDate(programStart, weekNumber), dayOfWeek - 1);
}

/**
 * The week of the program a day falls in, clamped to the program's length, so a page
 * always has a week to show: week 1 before it starts, the last week after it ends.
 */
export function currentWeekNumber(
  programStart: IsoDate,
  totalWeeks: number,
  on: IsoDate = today(),
): number {
  const elapsedWeeks = Math.floor(daysBetween(programStart, on) / 7);

  return Math.min(Math.max(elapsedWeeks + 1, 1), Math.max(totalWeeks, 1));
}

/** The Monday of the week a day falls in: a new program's default start. */
export function startOfIsoWeek(on: IsoDate = today()): IsoDate {
  // 1970-01-01 was a Thursday, ISO day index 3 counting Monday as 0.
  const days = Math.floor(toUtcMs(on) / MS_PER_DAY);
  const isoDayIndex = (((days + 3) % 7) + 7) % 7;

  return addDays(on, -isoDayIndex);
}
