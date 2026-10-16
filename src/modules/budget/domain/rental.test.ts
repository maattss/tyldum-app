import { describe, expect, test } from "vite-plus/test";
import type { BudgetItem } from "./budget-items";
import { kr } from "./money";
import { Portfolio } from "./portfolio";
import {
  rentalEquity,
  type RentalEvent,
  rentalMonth,
  type RentalUnit,
  rentalYear,
  withRentalEvents,
} from "./rental";

const unit: RentalUnit = { id: 1, name: "Fabrikkgaten", propertyAssetId: 10, mortgageAssetId: 11 };

const item = (overrides: Partial<BudgetItem>): BudgetItem => ({
  id: 1,
  name: "Item",
  kind: "cost",
  category: "housing",
  amountOre: 0,
  cadence: "monthly",
  start: { year: 2026, month: 1 },
  end: null,
  payslip: null,
  rentalUnitId: unit.id,
  ...overrides,
});

const rent = item({
  id: 1,
  name: "Husleie",
  kind: "income",
  category: null,
  amountOre: kr(15_000),
});
const common = item({ id: 2, name: "Felleskostnader", amountOre: kr(3_000) });
const fees = item({
  id: 3,
  name: "Kommunale avgifter",
  amountOre: kr(3_000),
  cadence: "quarterly",
  start: { year: 2026, month: 2 },
});
const salary = item({
  id: 4,
  name: "Lønn",
  kind: "income",
  category: null,
  amountOre: kr(50_000),
  rentalUnitId: null,
});
const items = [rent, common, fees, salary];

const portfolio = new Portfolio([
  {
    id: 10,
    name: "Fabrikkgaten",
    type: "property",
    ownershipShareBp: 5_000,
    values: [{ year: 2026, month: 1, ore: kr(5_000_000) }],
  },
  {
    id: 11,
    name: "Boliglån",
    type: "mortgage",
    ownershipShareBp: 5_000,
    values: [{ year: 2026, month: 9, ore: kr(3_000_000) }],
    loan: { annualRateBp: 600, repayment: "serial", termOre: kr(5_000), feeOre: 0 },
  },
]);

const october = { year: 2026, month: 10 };
const vacancy: RentalEvent = {
  id: 1,
  unitId: 1,
  year: 2026,
  month: 10,
  kind: "vacancy",
  amountOre: 0,
  note: "",
};
const repair: RentalEvent = {
  id: 2,
  unitId: 1,
  year: 2026,
  month: 10,
  kind: "cost",
  amountOre: kr(4_000),
  note: "Ny oppvaskmaskin",
};

describe("a rental month", () => {
  test("rent less costs and interest is taxed at 22 %; principal comes off the cash", () => {
    // Interest on 3 000 000 at 6 %: 15 000, half of it the user's.
    expect(rentalMonth(unit, items, [], portfolio, october)).toEqual({
      at: october,
      rent: kr(15_000),
      costs: kr(3_000),
      interest: kr(7_500),
      result: kr(4_500),
      tax: kr(990),
      principal: kr(2_500),
      cash: kr(1_010),
      vacant: false,
    });
  });

  test("an empty month has no rent, and the loss saves tax", () => {
    const month = rentalMonth(unit, items, [vacancy, repair], portfolio, october);

    expect(month).toMatchObject({
      rent: 0,
      costs: kr(7_000),
      result: -kr(14_500),
      tax: -kr(3_190),
      vacant: true,
    });
  });

  test("leaves the household's items out, and works without the assets", () => {
    expect(rentalMonth(unit, items, [], null, october)).toMatchObject({
      rent: kr(15_000),
      interest: 0,
      principal: 0,
    });
  });
});

describe("events in the household budget", () => {
  test("drop the rent of an empty month and add one-off costs", () => {
    const names = (at: typeof october) =>
      withRentalEvents(items, [vacancy, repair], at).map((each) => each.name);

    expect(names(october)).toEqual([
      "Felleskostnader",
      "Kommunale avgifter",
      "Lønn",
      "Ny oppvaskmaskin",
    ]);
    expect(names({ year: 2026, month: 11 })).toEqual([
      "Husleie",
      "Felleskostnader",
      "Kommunale avgifter",
      "Lønn",
    ]);
  });
});

describe("a rental year", () => {
  test("sums the months, counting the empty ones", () => {
    const year = rentalYear(unit, items, [vacancy, repair], null, 2026);

    expect(year).toMatchObject({
      rent: kr(15_000) * 11,
      // Twelve months of common costs, four quarters of fees, one repair.
      costs: kr(3_000) * 12 + kr(3_000) * 4 + kr(4_000),
      vacantMonths: 1,
    });
    expect(year.result).toBe(year.rent - year.costs - year.interest);
  });
});

describe("equity", () => {
  test("is the user's share of the home less their share of the loan", () => {
    const equity = rentalEquity(unit, items, [], portfolio, october);

    // 2 500 000 of the home, less half of 2 995 000 left on the loan after October's term.
    expect(equity.equity).toBe(kr(2_500_000) - kr(1_497_500));
    expect(equity.returnBp).toBe(Math.round((equity.yearResultAfterTax * 10_000) / equity.equity));
  });

  test("has no return without equity to divide by", () => {
    const deep = new Portfolio([{ ...portfolio.all[1]!, ownershipShareBp: 10_000 }]);

    expect(rentalEquity(unit, items, [], deep, october).returnBp).toBeNull();
  });
});
