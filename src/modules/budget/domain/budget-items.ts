import { termOn } from "./loan.js";
import type { Ore } from "./money.js";
import { applyShare, type Portfolio, shareBp } from "./portfolio.js";
import { addMonths, monthKey, type YearMonth } from "./year-month.js";

/**
 * The budget's fixed items: what comes in, what goes out and what is put aside, each on
 * its own cadence. A month's budget is the sum of what falls due in it; the averages
 * spread an item every three months or once a year evenly over the months between.
 */

/** Income comes in; a cost goes out for good; a saving goes out but stays yours. */
export const ITEM_KINDS = ["income", "cost", "saving"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const CADENCES = ["monthly", "quarterly", "yearly"] as const;
export type Cadence = (typeof CADENCES)[number];

/** What a cost is for. Income and savings have none. */
export const COST_CATEGORIES = [
  "housing",
  "food",
  "transport",
  "insurance",
  "subscriptions",
  "loans",
  "other",
] as const;
export type CostCategory = (typeof COST_CATEGORIES)[number];

/**
 * How tax is withheld from pay. A percentage ("prosenttrekk") applies to pay plus
 * benefits in kind every month. A table amount ("tabelltrekk") is the same each month
 * except December, when only half is withheld, as the tax tables are built for.
 */
export type PayslipTax = { kind: "percent"; rateBp: number } | { kind: "table"; ore: Ore };

/**
 * Pay as the payslip shows it, so a raise or a new tax rate is one change. Benefits in
 * kind (a phone, insurance) are taxed but not paid out; deductions (pension, union fees)
 * come off after tax.
 */
export type Payslip = {
  grossOre: Ore;
  benefitsInKindOre: Ore;
  deductionsOre: Ore;
  tax: PayslipTax;
};

export type BudgetItem = {
  id: number;
  name: string;
  kind: ItemKind;
  /** Set for a cost, null for income and savings. */
  category: CostCategory | null;
  /**
   * What is paid or received each time it falls due. From a payslip, the net pay of an
   * ordinary month (see amountIn for December).
   */
  amountOre: Ore;
  cadence: Cadence;
  /** Monthly income worked out from a payslip, or null for a plain amount. */
  payslip: Payslip | null;
  /**
   * Set on the items worked out from a loan's terms (see loanItems) rather than entered:
   * which loan, and which part of its term.
   */
  fromLoan?: { assetId: number; part: "interest" | "principal" };
  /** The rental unit the item belongs to (see rental.ts), or null for the household's. */
  rentalUnitId?: number | null;
  /** The first month it falls due; a quarterly item then falls due every third month. */
  start: YearMonth;
  /** The last month it counts in, or null while it runs on. */
  end: YearMonth | null;
};

const CADENCE_MONTHS: Record<Cadence, number> = { monthly: 1, quarterly: 3, yearly: 12 };

export function cadenceMonths(cadence: Cadence): number {
  return CADENCE_MONTHS[cadence];
}

/** Months since year 0, so two months can be subtracted. */
function monthIndex({ year, month }: YearMonth): number {
  return year * 12 + (month - 1);
}

/** Whether the item runs in the given month: on or after its start, not past its end. */
export function isActiveIn(item: BudgetItem, at: YearMonth): boolean {
  return (
    monthKey(at) >= monthKey(item.start) &&
    (item.end === null || monthKey(at) <= monthKey(item.end))
  );
}

/** Whether the item is paid or received in the given month. */
export function isDueIn(item: BudgetItem, at: YearMonth): boolean {
  return (
    isActiveIn(item, at) &&
    (monthIndex(at) - monthIndex(item.start)) % cadenceMonths(item.cadence) === 0
  );
}

/** Tax withheld in the given month. */
export function taxIn(payslip: Payslip, at: YearMonth): Ore {
  const { tax } = payslip;

  if (tax.kind === "percent") {
    return Math.round(((payslip.grossOre + payslip.benefitsInKindOre) * tax.rateBp) / 10_000);
  }

  return at.month === 12 ? Math.round(tax.ore / 2) : tax.ore;
}

/** What is paid out in the given month: pay, less tax and deductions. */
export function netPay(payslip: Payslip, at: YearMonth): Ore {
  return payslip.grossOre - taxIn(payslip, at) - payslip.deductionsOre;
}

/** Net pay in a month without anything special about it, as stored in `amountOre`. */
export function ordinaryNetPay(payslip: Payslip): Ore {
  return netPay(payslip, { year: 2000, month: 1 });
}

/** What the item comes to when it falls due in the given month. */
export function amountIn(item: BudgetItem, at: YearMonth): Ore {
  return item.payslip === null ? item.amountOre : netPay(item.payslip, at);
}

/** The whole amount in a month it falls due, nothing in the months between. */
export function amountDueIn(item: BudgetItem, at: YearMonth): Ore {
  return isDueIn(item, at) ? amountIn(item, at) : 0;
}

/**
 * Its share of a month, spread evenly: a quarterly 3 000 kr counts 1 000 kr a month, and
 * pay with half tax in December counts a twelfth of the year's net.
 */
export function monthlyShare(item: BudgetItem): Ore {
  if (item.payslip !== null) {
    const ordinary = ordinaryNetPay(item.payslip);
    const december = netPay(item.payslip, { year: 2000, month: 12 });

    return Math.round((ordinary * 11 + december) / 12);
  }

  return Math.round(item.amountOre / cadenceMonths(item.cadence));
}

/**
 * A month's budget: income, less fixed costs, is what is left; less planned savings, what
 * is free to spend.
 */
export type MonthPlan = {
  income: Ore;
  costs: Ore;
  saving: Ore;
  /** Income less fixed costs: what there is for own spending and saving. */
  left: Ore;
  /** What is left less planned savings. */
  free: Ore;
};

function planFrom(totals: Record<ItemKind, Ore>): MonthPlan {
  const left = totals.income - totals.cost;

  return {
    income: totals.income,
    costs: totals.cost,
    saving: totals.saving,
    left,
    free: left - totals.saving,
  };
}

function sumByKind(items: BudgetItem[], amount: (item: BudgetItem) => Ore): Record<ItemKind, Ore> {
  const totals: Record<ItemKind, Ore> = { income: 0, cost: 0, saving: 0 };

  for (const item of items) {
    totals[item.kind] += amount(item);
  }

  return totals;
}

/** The budget for one month, with each item counted in full in the months it falls due. */
export function planFor(items: BudgetItem[], at: YearMonth): MonthPlan {
  return planFrom(sumByKind(items, (item) => amountDueIn(item, at)));
}

/**
 * An ordinary month of the items running in `at`, with the quarterly and yearly ones
 * spread evenly: what the budget comes to over a year, a twelfth at a time.
 */
export function averagePlan(items: BudgetItem[], at: YearMonth): MonthPlan {
  return planFrom(sumByKind(items, (item) => (isActiveIn(item, at) ? monthlyShare(item) : 0)));
}

/** Monthly fixed costs per category, averaged as in averagePlan, largest first. */
export function costsByCategory(
  items: BudgetItem[],
  at: YearMonth,
): { category: CostCategory; ore: Ore }[] {
  const totals = new Map<CostCategory, Ore>();

  for (const item of items) {
    if (item.kind === "cost" && item.category !== null && isActiveIn(item, at)) {
      totals.set(item.category, (totals.get(item.category) ?? 0) + monthlyShare(item));
    }
  }

  return [...totals].map(([category, ore]) => ({ category, ore })).sort((a, b) => b.ore - a.ore);
}

export type ForecastMonth = {
  at: YearMonth;
  plan: MonthPlan;
  /** Items that fall due this month but not every month: the bills that make it differ. */
  irregular: BudgetItem[];
};

/**
 * The budget for `count` months from `from`, with the irregular items of each. `adjust`
 * turns the items into a given month's: adding a loan's term, or a rental's events.
 */
export function forecast(
  items: BudgetItem[],
  from: YearMonth,
  count: number,
  adjust: (items: BudgetItem[], at: YearMonth) => BudgetItem[] = (same) => same,
): ForecastMonth[] {
  return Array.from({ length: count }, (_, index) => {
    const at = addMonths(from, index);
    const month = adjust(items, at);

    return {
      at,
      plan: planFor(month, at),
      // One-off costs count as irregular too: they are why a month differs.
      irregular: month.filter(
        (item) =>
          (item.cadence !== "monthly" ||
            (item.end !== null && monthKey(item.start) === monthKey(item.end))) &&
          !item.fromLoan &&
          isDueIn(item, at),
      ),
    };
  });
}

const KIND_ORDER: Record<ItemKind, number> = { income: 0, cost: 1, saving: 2 };

/** Income, then costs by category, then savings; the largest first within each. */
export function sortItems(items: BudgetItem[]): BudgetItem[] {
  return items.toSorted(
    (a, b) =>
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      (a.category === null || b.category === null
        ? 0
        : COST_CATEGORIES.indexOf(a.category) - COST_CATEGORIES.indexOf(b.category)) ||
      monthlyShare(b) - monthlyShare(a) ||
      a.name.localeCompare(b.name),
  );
}

/**
 * A month's terms on the loans that have terms, as budget items: interest and fees are a
 * cost, the principal a saving, since paying it down lowers the debt. Worked out on the
 * balance before the month's term (the month before's, recorded or paid down), and
 * counted at the user's share of the loan.
 *
 * Their ids are negative, so they never clash with an entered item's.
 */
export function loanItems(portfolio: Portfolio, at: YearMonth): BudgetItem[] {
  return portfolio.owed().flatMap((asset): BudgetItem[] => {
    if (!asset.loan) {
      return [];
    }

    const before = portfolio.valuationOf(asset, addMonths(at, -1));
    // A loan first recorded this month has no balance before it; its own will do.
    const balance = before.source === "none" ? portfolio.valuationOf(asset, at) : before;

    if (balance.source === "none") {
      return [];
    }

    const term = termOn(balance.ore, asset.loan);
    const common = {
      name: asset.name,
      cadence: "monthly" as const,
      start: at,
      end: at,
      payslip: null,
    };
    const items: BudgetItem[] = [
      {
        ...common,
        id: -2 * asset.id,
        kind: "cost",
        category: "loans",
        amountOre: applyShare(term.interest + term.fee, shareBp(asset)),
        fromLoan: { assetId: asset.id, part: "interest" },
      },
      {
        ...common,
        id: -2 * asset.id - 1,
        kind: "saving",
        category: null,
        amountOre: applyShare(term.principal, shareBp(asset)),
        fromLoan: { assetId: asset.id, part: "principal" },
      },
    ];

    return items.filter((item) => item.amountOre > 0);
  });
}
