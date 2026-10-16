import type { Ore } from "./money.js";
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

export type BudgetItem = {
  id: number;
  name: string;
  kind: ItemKind;
  /** Set for a cost, null for income and savings. */
  category: CostCategory | null;
  /** What is paid or received each time it falls due. */
  amountOre: Ore;
  cadence: Cadence;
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

/** The whole amount in a month it falls due, nothing in the months between. */
export function amountDueIn(item: BudgetItem, at: YearMonth): Ore {
  return isDueIn(item, at) ? item.amountOre : 0;
}

/** Its share of a month, spread evenly: a quarterly 3 000 kr counts 1 000 kr a month. */
export function monthlyShare(item: BudgetItem): Ore {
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

/** The budget for `count` months from `from`, with the irregular items of each. */
export function forecast(items: BudgetItem[], from: YearMonth, count: number): ForecastMonth[] {
  return Array.from({ length: count }, (_, index) => {
    const at = addMonths(from, index);

    return {
      at,
      plan: planFor(items, at),
      irregular: items.filter((item) => item.cadence !== "monthly" && isDueIn(item, at)),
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
