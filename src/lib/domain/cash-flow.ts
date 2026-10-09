import type { Ore } from "./money.js";
import { addMonths, monthKey, type YearMonth } from "./year-month.js";

export type MonthCashFlow = YearMonth & { incomeOre: Ore; spendingOre: Ore };

export function savings(month: MonthCashFlow): Ore {
  return month.incomeOre - month.spendingOre;
}

/** The cash flow entered for one month, if any. */
export function cashFlowIn(
  months: readonly MonthCashFlow[],
  at: YearMonth,
): MonthCashFlow | undefined {
  return months.find((month) => monthKey(month) === monthKey(at));
}

export type CashFlowComparison = {
  current: MonthCashFlow | undefined;
  /** Changes since the month before; null where either month is missing. */
  incomeChange: Ore | null;
  spendingChange: Ore | null;
  savingsChange: Ore | null;
};

/**
 * This month against the calendar month before, for the stat tiles.
 *
 * Unlike net worth, cash flow does not carry forward: income is a flow within one month,
 * so a missing previous month means there is nothing to compare with, not a zero.
 */
export function compareWithPreviousMonth(
  months: readonly MonthCashFlow[],
  at: YearMonth,
): CashFlowComparison {
  const current = cashFlowIn(months, at);
  const previous = cashFlowIn(months, addMonths(at, -1));
  const change = (pick: (month: MonthCashFlow) => Ore) =>
    current && previous ? pick(current) - pick(previous) : null;

  return {
    current,
    incomeChange: change((month) => month.incomeOre),
    spendingChange: change((month) => month.spendingOre),
    savingsChange: change(savings),
  };
}

/**
 * Income and spending for each month of a window; null where nothing was entered.
 *
 * Null rather than zero, so a month that was never entered shows as no bar rather than
 * as a month with no income.
 */
export function cashFlowSeries(
  months: readonly MonthCashFlow[],
  window: readonly YearMonth[],
): { at: YearMonth; incomeOre: Ore | null; spendingOre: Ore | null }[] {
  return window.map((at) => {
    const month = cashFlowIn(months, at);

    return { at, incomeOre: month?.incomeOre ?? null, spendingOre: month?.spendingOre ?? null };
  });
}

/**
 * A share as a whole percentage for a legend: 0.374 → "37".
 *
 * Never "0" for a real holding: 10 000 kr of 11.5 million rounds to 0%, which would say
 * the money is not there. Anything above zero that rounds down to nothing reads "<1".
 */
export function percentLabel(share: number): string {
  const rounded = Math.round(share * 100);

  return share > 0 && rounded < 1 ? "<1" : String(rounded);
}
