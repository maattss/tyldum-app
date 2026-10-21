/**
 * The days a value chart is drawn over: a period back from today, or everything.
 */

export const RANGES = ["1m", "3m", "1y", "all"] as const;

export type Range = (typeof RANGES)[number];

const DAY = 86_400_000;
const DAYS_BACK: Record<Exclude<Range, "all">, number> = { "1m": 30, "3m": 91, "1y": 366 };

/** Above this many days a point a week is enough, and keeps a long history quick. */
const DAILY_UP_TO = 400;

function iso(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** Every day from one ISO date to another, both included. */
export function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];

  for (let day = Date.parse(`${from}T00:00:00Z`); iso(day) <= to; day += DAY) {
    days.push(iso(day));
  }

  return days;
}

/**
 * The days to draw for a period ending today, starting no earlier than the first day
 * with a value: every day, or for a long span every seventh counting back from today.
 */
export function chartDays(range: Range, today: string, first: string | null): string[] {
  if (first === null || first > today) {
    return [];
  }

  const back =
    range === "all" ? first : iso(Date.parse(`${today}T00:00:00Z`) - DAYS_BACK[range] * DAY);
  const days = daysBetween(back > first ? back : first, today);

  return days.length <= DAILY_UP_TO
    ? days
    : days.filter((_, index) => (days.length - 1 - index) % 7 === 0);
}
