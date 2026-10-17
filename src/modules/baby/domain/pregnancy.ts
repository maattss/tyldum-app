import { daysBetween, type IsoDate } from "../../training/domain/dates";

/** A pregnancy is counted as 280 days (40 weeks) from the first day of the last period. */
export const FULL_TERM_DAYS = 280;

export type PregnancyStatus = {
  /** Days until the due date; negative once it has passed. */
  daysLeft: number;
  /** Completed weeks and days, written "6+4". */
  weeks: number;
  days: number;
  /** The week one is in, as Norwegian maternity care counts it: completed weeks + 1. */
  pregnancyWeek: number;
  trimester: 1 | 2 | 3;
  /** How far along, 0 to 1. */
  progress: number;
};

/**
 * Where a pregnancy is on a given day, worked out from the due date alone. Trimesters end
 * at 13+6 and 27+6. Before the count begins (more than 280 days to go) there is nothing to
 * say, so null.
 */
export function pregnancyOn(dueDate: IsoDate, today: IsoDate): PregnancyStatus | null {
  const daysLeft = daysBetween(today, dueDate);
  const along = FULL_TERM_DAYS - daysLeft;

  if (along < 0) {
    return null;
  }

  const weeks = Math.floor(along / 7);

  return {
    daysLeft,
    weeks,
    days: along % 7,
    pregnancyWeek: weeks + 1,
    trimester: weeks < 14 ? 1 : weeks < 28 ? 2 : 3,
    progress: Math.min(along / FULL_TERM_DAYS, 1),
  };
}
