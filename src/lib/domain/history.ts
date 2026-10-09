import type { Ore } from "./money.js";
import type { RecordedValue } from "./portfolio.js";
import { monthKey, type YearMonth } from "./year-month.js";

export type HistoryRow = RecordedValue & {
  /** Change since the previous recorded value, or null for the first one. */
  change: Ore | null;
};

/** Recorded values oldest first, whatever order they arrived in. */
export function chronological(values: readonly RecordedValue[]): RecordedValue[] {
  return [...values].sort((a, b) => monthKey(a) - monthKey(b));
}

/**
 * The values recorded from a month onwards, oldest first: the sparkline's window.
 *
 * Recorded values only, not carried-forward ones; a sparkline of carried values would
 * draw a flat line and claim stability that was never measured.
 */
export function recordedSince(values: readonly RecordedValue[], from: YearMonth): RecordedValue[] {
  return chronological(values).filter((value) => monthKey(value) >= monthKey(from));
}

/**
 * Each recorded value with its change since the previous one, newest first, for the
 * detail page's table.
 */
export function historyRows(values: readonly RecordedValue[]): HistoryRow[] {
  return chronological(values)
    .map((value, index, all) => ({
      ...value,
      change: index === 0 ? null : value.ore - (all[index - 1]?.ore ?? 0),
    }))
    .reverse();
}

/**
 * Whether a change is good news: up is good for what you own, down is good for what you
 * owe. Null when there is no change to judge.
 */
export function isGoodChange(change: Ore | null, isLiability: boolean): boolean | null {
  if (change === null || change === 0) {
    return null;
  }

  return change > 0 !== isLiability;
}
