import { describe, expect, test } from "vite-plus/test";
import { cashFlowSeries, compareWithPreviousMonth, percentLabel, savings } from "./cash-flow.js";
import { kr } from "./money.js";

const month = (year: number, m: number, income: number, spending: number) => ({
  year,
  month: m,
  incomeOre: kr(income),
  spendingOre: kr(spending),
});

describe("savings", () => {
  test("is income minus spending, and can be negative", () => {
    expect(savings(month(2026, 8, 50_000, 30_000))).toBe(kr(20_000));
    expect(savings(month(2026, 8, 30_000, 35_000))).toBe(kr(-5_000));
  });
});

describe("compareWithPreviousMonth", () => {
  test("compares with the calendar month before, across a year boundary", () => {
    const comparison = compareWithPreviousMonth(
      [month(2025, 12, 50_000, 30_000), month(2026, 1, 52_000, 29_000)],
      { year: 2026, month: 1 },
    );

    expect(comparison.incomeChange).toBe(kr(2_000));
    expect(comparison.spendingChange).toBe(kr(-1_000));
    expect(comparison.savingsChange).toBe(kr(3_000));
  });

  test("has no changes when the previous month was not entered", () => {
    // Cash flow does not carry forward: a missing month is not a month of zero income.
    const comparison = compareWithPreviousMonth([month(2026, 8, 50_000, 30_000)], {
      year: 2026,
      month: 8,
    });

    expect(comparison.current?.incomeOre).toBe(kr(50_000));
    expect(comparison.incomeChange).toBeNull();
  });

  test("has no current month when this month was not entered", () => {
    const comparison = compareWithPreviousMonth([month(2026, 7, 1, 1)], { year: 2026, month: 8 });

    expect(comparison.current).toBeUndefined();
    expect(comparison.savingsChange).toBeNull();
  });
});

describe("cashFlowSeries", () => {
  test("leaves months that were never entered as null, not zero", () => {
    const series = cashFlowSeries(
      [month(2026, 7, 50_000, 30_000)],
      [
        { year: 2026, month: 6 },
        { year: 2026, month: 7 },
      ],
    );

    expect(series.map(({ incomeOre, spendingOre }) => [incomeOre, spendingOre])).toEqual([
      [null, null],
      [kr(50_000), kr(30_000)],
    ]);
  });
});

describe("percentLabel", () => {
  test("rounds to a whole percentage", () => {
    expect(percentLabel(0.374)).toBe("37");
    expect(percentLabel(1)).toBe("100");
  });

  test("never shows a real holding as 0%", () => {
    expect(percentLabel(10_000 / 11_500_000)).toBe("<1");
    expect(percentLabel(0)).toBe("0");
  });
});
