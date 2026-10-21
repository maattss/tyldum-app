import { describe, expect, test } from "vite-plus/test";
import type { AssetType } from "./asset-type.js";
import { kr } from "./money.js";
import {
  automaticSetup,
  isAutomatic,
  latestChange,
  Portfolio,
  type PortfolioAsset,
  recordedValueIn,
  valueAt,
} from "./portfolio.js";

let nextId = 1;

/**
 * An asset and its history, in memory. `values` rows are [year, month, kroner].
 */
function asset(name: string, type: AssetType, values: [number, number, number][] = []) {
  return {
    id: nextId++,
    name,
    type,
    values: values.map(([year, month, kroner]) => ({ year, month, ore: kr(kroner) })),
  } satisfies PortfolioAsset;
}

const aug = { year: 2026, month: 8 };

describe("valueAt (carry forward)", () => {
  test("keeps the last recorded value in months where nothing was entered", () => {
    const house = asset("Huset", "property", [[2026, 3, 4_000_000]]);

    expect(valueAt(house, aug)).toBe(kr(4_000_000));
  });

  test("is zero before the first recorded value", () => {
    // Carry forward, never backward: a house bought in June was not owned in March.
    const house = asset("Huset", "property", [[2026, 6, 4_000_000]]);

    expect(valueAt(house, { year: 2026, month: 3 })).toBe(0);
  });

  test("reads the nearest earlier value, not the newest one", () => {
    // Otherwise every point on the net worth chart would show today's figure.
    const account = asset("Sparekonto", "bank_account", [
      [2026, 2, 10_000],
      [2026, 5, 20_000],
      [2026, 8, 30_000],
    ]);

    expect(valueAt(account, { year: 2026, month: 4 })).toBe(kr(10_000));
    expect(valueAt(account, aug)).toBe(kr(30_000));
  });

  test("does not depend on the order values arrive in", () => {
    const account = asset("Sparekonto", "bank_account", [
      [2026, 8, 30_000],
      [2026, 2, 10_000],
      [2026, 5, 20_000],
    ]);

    expect(valueAt(account, { year: 2026, month: 6 })).toBe(kr(20_000));
  });
});

describe("recordedValueIn", () => {
  test("returns only what was typed for that month, carrying nothing", () => {
    const account = asset("Sparekonto", "bank_account", [[2026, 5, 20_000]]);

    expect(recordedValueIn(account, { year: 2026, month: 5 })).toBe(kr(20_000));
    expect(recordedValueIn(account, aug)).toBeNull();
  });
});

describe("Portfolio", () => {
  test("splits what is owned from what is owed", () => {
    const portfolio = new Portfolio([
      asset("Huset", "property"),
      asset("Boliglån", "mortgage"),
      asset("Sparekonto", "bank_account"),
    ]);

    expect(portfolio.owned().map((a) => a.name)).toEqual(["Huset", "Sparekonto"]);
    expect(portfolio.owed().map((a) => a.name)).toEqual(["Boliglån"]);
  });

  test("net worth is what is owned minus what is owed", () => {
    const portfolio = new Portfolio([
      asset("Huset", "property", [[2026, 8, 4_000_000]]),
      asset("Boliglån", "mortgage", [[2026, 8, 2_500_000]]),
    ]);

    expect(portfolio.ownedTotal(aug)).toBe(kr(4_000_000));
    expect(portfolio.owedTotal(aug)).toBe(kr(2_500_000));
    expect(portfolio.netWorth(aug)).toBe(kr(1_500_000));
  });

  test("net worth can be negative", () => {
    const portfolio = new Portfolio([
      asset("Huset", "property", [[2026, 8, 3_000_000]]),
      asset("Boliglån", "mortgage", [[2026, 8, 3_400_000]]),
    ]);

    expect(portfolio.netWorth(aug)).toBe(kr(-400_000));
  });

  test("a month with nothing recorded still counts what was recorded earlier", () => {
    // The bug that zeroed net worth on the first of every month.
    const portfolio = new Portfolio([asset("Huset", "property", [[2026, 3, 4_000_000]])]);

    expect(portfolio.netWorth(aug)).toBe(kr(4_000_000));
  });

  test("an empty portfolio is worth nothing rather than erroring", () => {
    const portfolio = new Portfolio([]);

    expect(portfolio.netWorth(aug)).toBe(0);
    expect(portfolio.allocation(aug)).toEqual([]);
    expect(portfolio.hasAnyValueBy(aug)).toBe(false);
  });

  test("nothing is recorded until the first entry, and everything after it is", () => {
    const portfolio = new Portfolio([asset("Sparekonto", "bank_account", [[2026, 5, 10_000]])]);

    expect(portfolio.hasAnyValueBy({ year: 2026, month: 4 })).toBe(false);
    expect(portfolio.hasAnyValueBy({ year: 2026, month: 5 })).toBe(true);
    expect(portfolio.hasAnyValueBy({ year: 2026, month: 12 })).toBe(true);
  });

  test("the year is not confused with the month across a boundary", () => {
    const portfolio = new Portfolio([asset("Sparekonto", "bank_account", [[2025, 12, 10_000]])]);

    expect(portfolio.hasAnyValueBy({ year: 2026, month: 1 })).toBe(true);
    expect(portfolio.hasAnyValueBy({ year: 2025, month: 11 })).toBe(false);
    expect(portfolio.netWorth({ year: 2026, month: 1 })).toBe(kr(10_000));
  });

  test("the net worth series has gaps before anything was recorded", () => {
    // A gap is "not measured", which a chart must not draw as a plunge to zero.
    const portfolio = new Portfolio([asset("Sparekonto", "bank_account", [[2026, 7, 10_000]])]);

    expect(
      portfolio.netWorthSeries([
        { year: 2026, month: 6 },
        { year: 2026, month: 7 },
        { year: 2026, month: 8 },
      ]),
    ).toEqual([null, kr(10_000), kr(10_000)]);
  });
});

describe("Portfolio.allocation", () => {
  test("groups by type and puts the largest first", () => {
    const allocation = new Portfolio([
      asset("Sparekonto", "bank_account", [[2026, 8, 100_000]]),
      asset("Brukskonto", "bank_account", [[2026, 8, 50_000]]),
      asset("Huset", "property", [[2026, 8, 4_000_000]]),
    ]).allocation(aug);

    expect(allocation.map(({ label, ore }) => [label.en, ore])).toEqual([
      ["Property", kr(4_000_000)],
      // The two accounts are one slice, not two.
      ["Bank account", kr(150_000)],
    ]);
  });

  test("leaves liabilities out", () => {
    const allocation = new Portfolio([
      asset("Huset", "property", [[2026, 8, 4_000_000]]),
      asset("Boliglån", "mortgage", [[2026, 8, 2_500_000]]),
    ]).allocation(aug);

    expect(allocation.map((slice) => slice.type)).toEqual(["property"]);
  });

  test("leaves out a type with nothing in it", () => {
    const allocation = new Portfolio([
      asset("Huset", "property", [[2026, 8, 4_000_000]]),
      asset("Tom konto", "bank_account", [[2026, 8, 0]]),
      asset("Aldri ført", "cash"),
    ]).allocation(aug);

    expect(allocation.map((slice) => slice.type)).toEqual(["property"]);
  });

  test("carries each type's fixed palette slot", () => {
    const [slice] = new Portfolio([asset("Fond", "stock", [[2026, 8, 200_000]])]).allocation(aug);

    expect(slice?.seriesSlot).toBe(3);
  });
});

describe("latestChange", () => {
  test("compares the two most recent recorded points, skipping gaps", () => {
    // Comparing against the null slot would report all of net worth as this month's gain.
    expect(latestChange([kr(100), kr(150), null, kr(175)])).toBe(kr(25));
  });

  test("is null with fewer than two recorded points", () => {
    expect(latestChange([null, kr(100)])).toBeNull();
    expect(latestChange([])).toBeNull();
  });
});

describe("Portfolio with estimators", () => {
  test("totals use the estimate, and say that they do", () => {
    const car = {
      ...asset("Bil", "car", [[2025, 8, 200_000]]),
      estimator: { kind: "depreciation", annualRateBp: 1200 } as const,
    };
    const account = asset("Sparekonto", "bank_account", [[2026, 8, 50_000]]);
    const portfolio = new Portfolio([car, account]);

    expect(portfolio.ownedTotal(aug)).toBe(kr(176_000) + kr(50_000));
    expect(portfolio.valuationOf(car, aug).source).toBe("estimated");
    expect(portfolio.includesEstimates(portfolio.owned(), aug)).toBe(true);
    expect(portfolio.includesEstimates([account], aug)).toBe(false);
  });
});

describe("Portfolio with ownership shares", () => {
  test("net worth counts only the user's share, of what is owned and what is owed", () => {
    const flat = {
      ...asset("Leilighet", "property", [[2026, 8, 4_000_000]]),
      ownershipShareBp: 5500,
    };
    const loan = {
      ...asset("Boliglån", "mortgage", [[2026, 8, 2_000_000]]),
      ownershipShareBp: 5000,
    };
    const portfolio = new Portfolio([flat, loan]);

    expect(portfolio.valuationOf(flat, aug).ore).toBe(kr(4_000_000));
    expect(portfolio.shareOf(flat, aug).ore).toBe(kr(2_200_000));
    expect(portfolio.ownedTotal(aug)).toBe(kr(2_200_000));
    expect(portfolio.owedTotal(aug)).toBe(kr(1_000_000));
    expect(portfolio.netWorth(aug)).toBe(kr(1_200_000));
    expect(portfolio.allocation(aug)[0]?.ore).toBe(kr(2_200_000));
  });

  test("an estimate is made from the whole value, then shared", () => {
    const car = {
      ...asset("Bil", "car", [[2025, 8, 200_000]]),
      estimator: { kind: "depreciation", annualRateBp: 1200 } as const,
      ownershipShareBp: 5000,
    };
    const share = new Portfolio([car]).shareOf(car, aug);

    expect(share).toEqual({ ore: kr(88_000), source: "estimated" });
  });

  test("an asset without a share is owned in full", () => {
    const account = asset("Sparekonto", "bank_account", [[2026, 8, 50_000]]);

    expect(new Portfolio([account]).shareOf(account, aug).ore).toBe(kr(50_000));
  });
});

describe("isAutomatic and automaticSetup", () => {
  const terms = {
    annualRateBp: 495,
    repayment: "annuity",
    termOre: kr(15_000),
    feeOre: 0,
  } as const;

  test("an asset with trades, a loan's terms or an estimate keeps itself up to date", () => {
    const loan = { ...asset("Boliglån", "mortgage", [[2026, 1, 3_000_000]]), loan: terms };
    const house = {
      ...asset("Huset", "property", [[2026, 1, 4_000_000]]),
      estimator: { kind: "depreciation", annualRateBp: 0 } as const,
    };
    const stocks = {
      ...asset("Aksjer", "stock"),
      trades: [
        { id: 1, instrumentId: 1, date: "2026-01-02", side: "buy", units: 1, amountOre: 100 },
      ],
    } satisfies PortfolioAsset;

    expect([loan, house, stocks].map(isAutomatic)).toEqual([true, true, true]);
    expect([loan, house, stocks].map(automaticSetup)).toEqual([null, null, null]);
  });

  test("a home, car or loan without one points to its setup; a savings account to none", () => {
    expect(automaticSetup(asset("Huset", "property", [[2026, 1, 4_000_000]]))).toBe("estimate");
    expect(automaticSetup(asset("Bilen", "car"))).toBe("estimate");
    expect(automaticSetup(asset("Billån", "loan"))).toBe("loan");
    expect(isAutomatic(asset("Sparekonto", "bank_account", [[2026, 1, 50_000]]))).toBe(false);
    expect(automaticSetup(asset("Sparekonto", "bank_account"))).toBeNull();
  });

  test("terms without a value to start from are not enough", () => {
    expect(isAutomatic({ ...asset("Billån", "loan"), loan: terms })).toBe(false);
  });
});
