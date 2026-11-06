import { addDays, type IsoDate, startOfIsoWeek } from "./dates.js";

/** Sessions a week that count towards the streak: the low end of the aim of 2–3. */
export const WEEKLY_AIM = 2;

/**
 * The days trained in the week of `on` (Monday first, no repeats), and how many weeks in a
 * row before it reached the aim. The current week does not break the streak while it is
 * still going; it adds to it once it reaches the aim.
 */
export function trainingWeek(
  performedOn: readonly IsoDate[],
  on: IsoDate,
): { days: IsoDate[]; streakWeeks: number } {
  const monday = startOfIsoWeek(on);
  const perWeek = new Map<IsoDate, number>();

  for (const date of performedOn) {
    const week = startOfIsoWeek(date);
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }

  const days = [...new Set(performedOn.filter((date) => date >= monday && date <= on))].sort();
  let streakWeeks = (perWeek.get(monday) ?? 0) >= WEEKLY_AIM ? 1 : 0;

  for (
    let week = addDays(monday, -7);
    (perWeek.get(week) ?? 0) >= WEEKLY_AIM;
    week = addDays(week, -7)
  ) {
    streakWeeks += 1;
  }

  return { days, streakWeeks };
}
