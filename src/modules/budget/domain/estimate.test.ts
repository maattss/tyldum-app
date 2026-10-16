import { describe, expect, test } from "vite-plus/test";
import { type Estimator, indexAt, seriesKey, valuation } from "./estimate.js";
import { kr } from "./money.js";

const oslo = seriesKey("001", "03");
const indexes = new Map([
  [
    oslo,
    [
      { year: 2025, quarter: 4, value: 172.9 },
      { year: 2026, quarter: 1, value: 177.2 },
      { year: 2026, quarter: 2, value: 181.0 },
    ],
  ],
]);

const flat = { kind: "house_index", region: "001", housingType: "03" } as const satisfies Estimator;
const car = { kind: "depreciation", annualRateBp: 1200 } as const satisfies Estimator;
const value = (year: number, month: number, kroner: number) => ({ year, month, ore: kr(kroner) });

describe("valuation", () => {
  test("a month with a recorded value is that value, whatever the estimator", () => {
    expect(valuation([value(2026, 1, 4_000_000)], { year: 2026, month: 1 }, flat, indexes)).toEqual(
      { ore: kr(4_000_000), source: "recorded" },
    );
  });

  test("nothing before the first recorded value, as before", () => {
    expect(valuation([value(2026, 5, 1)], { year: 2026, month: 1 }, car, indexes).source).toBe(
      "none",
    );
  });

  test("without an estimator the last value is carried forward unchanged", () => {
    expect(valuation([value(2026, 1, 100)], { year: 2026, month: 8 }, null, indexes)).toEqual({
      ore: kr(100),
      source: "carried",
    });
  });

  test("a home moves with the regional index from the quarter it was valued in", () => {
    // Valued in January (Q1, 177.2); by May (Q2, 181.0) the index is up 2.14 %.
    const estimate = valuation(
      [value(2026, 1, 4_000_000)],
      { year: 2026, month: 5 },
      flat,
      indexes,
    );

    expect(estimate.source).toBe("estimated");
    expect(estimate.ore).toBe(Math.round(kr(4_000_000) * (181.0 / 177.2)));
  });

  test("a home falls back to carrying forward when its index has not been loaded", () => {
    const bergen = { kind: "house_index", region: "003", housingType: "01" } as const;

    expect(
      valuation([value(2026, 1, 4_000_000)], { year: 2026, month: 5 }, bergen, indexes).source,
    ).toBe("carried");
  });

  test("a car loses its yearly rate, pro rata by month", () => {
    const yearLater = valuation([value(2025, 3, 200_000)], { year: 2026, month: 3 }, car, indexes);
    const halfYear = valuation([value(2025, 3, 200_000)], { year: 2025, month: 9 }, car, indexes);

    expect(yearLater.ore).toBe(kr(176_000));
    expect(halfYear.ore).toBe(Math.round(kr(200_000) * 0.88 ** 0.5));
  });

  test("a newly recorded value becomes the new starting point", () => {
    // The estimate from 2025 is irrelevant once a real value is typed in 2026.
    const estimate = valuation(
      [value(2025, 1, 200_000), value(2026, 1, 150_000)],
      { year: 2026, month: 7 },
      car,
      indexes,
    );

    expect(estimate.ore).toBe(Math.round(kr(150_000) * 0.88 ** 0.5));
  });
});

describe("valuation of a loan with terms", () => {
  const loan = {
    annualRateBp: 600,
    repayment: "serial" as const,
    termOre: kr(5_000),
    feeOre: 0,
  };
  const values = [{ year: 2026, month: 3, ore: kr(2_000_000) }];

  test("is paid down one term a month from the last recorded balance", () => {
    expect(valuation(values, { year: 2026, month: 9 }, null, new Map(), loan)).toEqual({
      ore: kr(1_970_000),
      source: "estimated",
    });
  });

  test("a recorded balance still wins, and nothing before it", () => {
    expect(valuation(values, { year: 2026, month: 3 }, null, new Map(), loan).source).toBe(
      "recorded",
    );
    expect(valuation(values, { year: 2026, month: 2 }, null, new Map(), loan).source).toBe("none");
  });
});

describe("indexAt", () => {
  test("uses the quarter a month falls in", () => {
    expect(indexAt(indexes.get(oslo)!, { year: 2026, month: 4 })).toBe(181.0);
    expect(indexAt(indexes.get(oslo)!, { year: 2026, month: 3 })).toBe(177.2);
  });

  test("uses the latest published quarter for months SSB has not reached yet", () => {
    expect(indexAt(indexes.get(oslo)!, { year: 2026, month: 10 })).toBe(181.0);
  });

  test("has nothing for months before the series starts", () => {
    expect(indexAt(indexes.get(oslo)!, { year: 2025, month: 1 })).toBeUndefined();
  });
});
