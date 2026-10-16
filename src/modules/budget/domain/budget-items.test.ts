import { describe, expect, test } from "vite-plus/test";
import {
  amountDueIn,
  averagePlan,
  type BudgetItem,
  costsByCategory,
  forecast,
  isDueIn,
  netPay,
  type Payslip,
  taxIn,
  monthlyShare,
  planFor,
  sortItems,
} from "./budget-items";
import { kr } from "./money";

let nextId = 1;

function item(overrides: Partial<BudgetItem>): BudgetItem {
  return {
    id: nextId++,
    name: "Item",
    kind: "cost",
    category: "other",
    amountOre: kr(1_000),
    cadence: "monthly",
    start: { year: 2026, month: 1 },
    end: null,
    payslip: null,
    ...overrides,
  };
}

const salary = item({ name: "Lønn", kind: "income", category: null, amountOre: kr(50_000) });
const rent = item({ name: "Felleskostnader", category: "housing", amountOre: kr(4_000) });
const food = item({ name: "Mat", category: "food", amountOre: kr(8_000) });
const fees = item({
  name: "Kommunale avgifter",
  category: "housing",
  amountOre: kr(3_000),
  cadence: "quarterly",
  start: { year: 2026, month: 2 },
});
const insurance = item({
  name: "Bilforsikring",
  category: "insurance",
  amountOre: kr(6_000),
  cadence: "yearly",
  start: { year: 2025, month: 11 },
});
const fund = item({ name: "Fondssparing", kind: "saving", category: null, amountOre: kr(5_000) });

const items = [salary, rent, food, fees, insurance, fund];

describe("when an item falls due", () => {
  test("monthly items fall due every month from their start", () => {
    expect(isDueIn(rent, { year: 2025, month: 12 })).toBe(false);
    expect(isDueIn(rent, { year: 2026, month: 1 })).toBe(true);
    expect(isDueIn(rent, { year: 2031, month: 7 })).toBe(true);
  });

  test("quarterly items every third month from their start, across years", () => {
    const due = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((month) =>
      isDueIn(fees, { year: 2026, month }),
    );

    expect(due).toEqual([2, 5, 8, 11]);
    expect(isDueIn(fees, { year: 2027, month: 2 })).toBe(true);
  });

  test("yearly items in the same month each year", () => {
    expect(isDueIn(insurance, { year: 2026, month: 11 })).toBe(true);
    expect(isDueIn(insurance, { year: 2026, month: 10 })).toBe(false);
  });

  test("nothing after the end month, which itself still counts", () => {
    const loan = item({ end: { year: 2026, month: 6 } });

    expect(isDueIn(loan, { year: 2026, month: 6 })).toBe(true);
    expect(isDueIn(loan, { year: 2026, month: 7 })).toBe(false);
  });

  test("in full when due, nothing in between", () => {
    expect(amountDueIn(fees, { year: 2026, month: 5 })).toBe(kr(3_000));
    expect(amountDueIn(fees, { year: 2026, month: 6 })).toBe(0);
  });
});

describe("a month's budget", () => {
  test("income less fixed costs is left; less savings, free to spend", () => {
    // May 2026: the quarterly fees fall due, the yearly insurance does not.
    expect(planFor(items, { year: 2026, month: 5 })).toEqual({
      income: kr(50_000),
      costs: kr(15_000),
      saving: kr(5_000),
      left: kr(35_000),
      free: kr(30_000),
    });
  });

  test("a month with a yearly bill has less left", () => {
    expect(planFor(items, { year: 2026, month: 11 }).costs).toBe(kr(21_000));
  });

  test("the average spreads quarterly and yearly items evenly", () => {
    expect(monthlyShare(fees)).toBe(kr(1_000));
    expect(monthlyShare(insurance)).toBe(kr(500));
    expect(averagePlan(items, { year: 2026, month: 6 })).toMatchObject({
      costs: kr(13_500),
      free: kr(31_500),
    });
  });

  test("the average leaves out items not running yet", () => {
    expect(averagePlan(items, { year: 2025, month: 12 })).toMatchObject({
      income: 0,
      costs: kr(500),
    });
  });

  test("costs per category, largest first", () => {
    expect(costsByCategory(items, { year: 2026, month: 6 })).toEqual([
      { category: "food", ore: kr(8_000) },
      { category: "housing", ore: kr(5_000) },
      { category: "insurance", ore: kr(500) },
    ]);
  });
});

describe("forecast", () => {
  test("names the irregular bills in the months they fall", () => {
    const months = forecast(items, { year: 2026, month: 10 }, 3);

    expect(months.map((month) => month.at)).toEqual([
      { year: 2026, month: 10 },
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
    ]);
    expect(months.map((month) => month.irregular.map((due) => due.name))).toEqual([
      [],
      ["Kommunale avgifter", "Bilforsikring"],
      [],
    ]);
    expect(months.map((month) => month.plan.free)).toEqual([kr(33_000), kr(24_000), kr(33_000)]);
  });
});

test("sorts income, then costs by category, then savings", () => {
  expect(sortItems([fund, insurance, food, salary, fees, rent]).map((each) => each.name)).toEqual([
    "Lønn",
    "Felleskostnader",
    "Kommunale avgifter",
    "Mat",
    "Bilforsikring",
    "Fondssparing",
  ]);
});

describe("pay from a payslip", () => {
  const table: Payslip = {
    grossOre: kr(70_000),
    benefitsInKindOre: kr(500),
    deductionsOre: kr(1_400),
    tax: { kind: "table", ore: kr(20_000) },
  };
  const percent: Payslip = { ...table, tax: { kind: "percent", rateBp: 3_000 } };
  const october = { year: 2026, month: 10 };
  const december = { year: 2026, month: 12 };

  test("a percentage applies to pay plus benefits in kind, every month", () => {
    expect(taxIn(percent, october)).toBe(kr(21_150));
    expect(taxIn(percent, december)).toBe(kr(21_150));
  });

  test("a table amount is halved in December", () => {
    expect(taxIn(table, october)).toBe(kr(20_000));
    expect(taxIn(table, december)).toBe(kr(10_000));
  });

  test("net pay is pay less tax and deductions; benefits in kind are not paid out", () => {
    expect(netPay(table, october)).toBe(kr(48_600));
    expect(netPay(table, december)).toBe(kr(58_600));
  });

  test("the budget counts December's net pay in December, and spreads it in the average", () => {
    const salary = item({
      kind: "income",
      category: null,
      amountOre: kr(48_600),
      payslip: table,
    });

    expect(planFor([salary], october).income).toBe(kr(48_600));
    expect(planFor([salary], december).income).toBe(kr(58_600));
    expect(monthlyShare(salary)).toBe(Math.round((kr(48_600) * 11 + kr(58_600)) / 12));
  });
});
