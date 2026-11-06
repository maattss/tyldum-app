import { type BudgetItem, isDueIn, loanItems, planFor } from "./budget-items.js";
import type { Ore } from "./money.js";
import { applyShare, type Portfolio, shareBp } from "./portfolio.js";
import { addMonths, monthKey, type YearMonth } from "./year-month.js";

/**
 * A rented-out home: the property, the loan on it, and the fixed items that belong to it
 * (rent in, common costs, municipal fees, insurance, maintenance).
 *
 * The result is worked out as for a second home let out in full ("sekundærbolig"): rent
 * less costs and interest is taxed as ordinary income, and a loss is deducted from other
 * income, so it saves tax at the same rate. Letting out part of the home one lives in has
 * other rules and is not modelled.
 */

/** Tax on ordinary income ("alminnelig inntekt"), 22 % since 2019. */
export const ORDINARY_TAX_BP = 2_200;

export type RentalUnit = {
  id: number;
  name: string;
  propertyAssetId: number | null;
  mortgageAssetId: number | null;
};

export const RENTAL_EVENT_KINDS = ["vacancy", "cost"] as const;
export type RentalEventKind = (typeof RENTAL_EVENT_KINDS)[number];

/**
 * Something that happened in one month: no tenant (no rent that month), or a one-off cost
 * such as a repair.
 */
export type RentalEvent = YearMonth & {
  id: number;
  unitId: number;
  kind: RentalEventKind;
  /** The cost; 0 for a vacancy. */
  amountOre: Ore;
  note: string;
};

const sameMonth = (a: YearMonth, b: YearMonth) => monthKey(a) === monthKey(b);

/**
 * The items as they fall in one month once the rentals' events are counted: no rent from
 * a unit standing empty, and each one-off cost as a cost of its own. The household budget
 * and each unit's result both start from these.
 */
export function withRentalEvents(
  items: BudgetItem[],
  events: RentalEvent[],
  at: YearMonth,
): BudgetItem[] {
  const vacant = new Set(
    events.filter((event) => event.kind === "vacancy" && sameMonth(event, at)).map((e) => e.unitId),
  );
  const kept = items.filter(
    (item) =>
      !(item.kind === "income" && item.rentalUnitId != null && vacant.has(item.rentalUnitId)),
  );
  const oneOffs: BudgetItem[] = events
    .filter((event) => event.kind === "cost" && sameMonth(event, at))
    .map((event) => ({
      // Negative and well apart from the loans' (see loanItems), so ids never clash.
      id: -1_000_000 - event.id,
      name: event.note,
      kind: "cost",
      category: "housing",
      amountOre: event.amountOre,
      cadence: "monthly",
      start: at,
      end: at,
      payslip: null,
      rentalUnitId: event.unitId,
    }));

  return [...kept, ...oneOffs];
}

export type RentalMonth = {
  at: YearMonth;
  rent: Ore;
  /** Fixed and one-off costs, without the loan. */
  costs: Ore;
  /** The loan's interest and fees. */
  interest: Ore;
  /** Rent less costs and interest: what is taxed. */
  result: Ore;
  /** 22 % of the result; negative when a loss saves tax on other income. */
  tax: Ore;
  /** The loan's principal: paid out, but kept as equity in the home. */
  principal: Ore;
  /** What is left in the account after tax and the principal. */
  cash: Ore;
  vacant: boolean;
};

/** One month of a unit: its rent, costs, the loan's term, the tax and the cash left. */
export function rentalMonth(
  unit: RentalUnit,
  items: BudgetItem[],
  events: RentalEvent[],
  portfolio: Portfolio | null,
  at: YearMonth,
): RentalMonth {
  const own = withRentalEvents(items, events, at).filter(
    (item) => item.rentalUnitId === unit.id && isDueIn(item, at),
  );
  const loan =
    portfolio === null
      ? []
      : loanItems(portfolio, at).filter((item) => item.fromLoan?.assetId === unit.mortgageAssetId);
  const plan = planFor(own, at);
  const interest = loan
    .filter((item) => item.fromLoan?.part === "interest")
    .reduce((sum, item) => sum + item.amountOre, 0);
  const principal = loan
    .filter((item) => item.fromLoan?.part === "principal")
    .reduce((sum, item) => sum + item.amountOre, 0);
  const result = plan.income - plan.costs - interest;
  const tax = Math.round((result * ORDINARY_TAX_BP) / 10_000);

  return {
    at,
    rent: plan.income,
    costs: plan.costs,
    interest,
    result,
    tax,
    principal,
    cash: result - tax - principal,
    vacant: events.some(
      (event) => event.unitId === unit.id && event.kind === "vacancy" && sameMonth(event, at),
    ),
  };
}

export type RentalYear = {
  year: number;
  months: RentalMonth[];
  rent: Ore;
  costs: Ore;
  interest: Ore;
  result: Ore;
  tax: Ore;
  principal: Ore;
  cash: Ore;
  vacantMonths: number;
};

/**
 * A calendar year of a unit, as the tax return wants it: rent and deductible costs go on
 * the rental form, while the loan's interest is deducted with the rest of one's interest.
 */
export function rentalYear(
  unit: RentalUnit,
  items: BudgetItem[],
  events: RentalEvent[],
  portfolio: Portfolio | null,
  year: number,
): RentalYear {
  const months = Array.from({ length: 12 }, (_, index) =>
    rentalMonth(unit, items, events, portfolio, { year, month: index + 1 }),
  );
  const sum = (field: keyof Omit<RentalMonth, "at" | "vacant">) =>
    months.reduce((total, month) => total + month[field], 0);

  return {
    year,
    months,
    rent: sum("rent"),
    costs: sum("costs"),
    interest: sum("interest"),
    result: sum("result"),
    tax: sum("tax"),
    principal: sum("principal"),
    cash: sum("cash"),
    vacantMonths: months.filter((month) => month.vacant).length,
  };
}

export type RentalEquity = {
  /** The user's share of the home's value, less their share of the loan. */
  equity: Ore;
  /** The result after tax over the twelve months up to `at`. */
  yearResultAfterTax: Ore;
  /** That, as a share of the equity in basis points; null without equity to divide by. */
  returnBp: number | null;
};

/**
 * Equity in the unit and the year's return on it. The return is the cash result after
 * tax only: a change in the home's price is not counted, nor is the principal, which
 * moves money into the equity rather than earning any.
 */
export function rentalEquity(
  unit: RentalUnit,
  items: BudgetItem[],
  events: RentalEvent[],
  portfolio: Portfolio,
  at: YearMonth,
): RentalEquity {
  const shareOf = (assetId: number | null) => {
    const asset = portfolio.all.find((candidate) => candidate.id === assetId);

    return asset === undefined
      ? 0
      : applyShare(portfolio.valuationOf(asset, at).ore, shareBp(asset));
  };
  const equity = shareOf(unit.propertyAssetId) - shareOf(unit.mortgageAssetId);
  const yearResultAfterTax = Array.from({ length: 12 }, (_, index) =>
    rentalMonth(unit, items, events, portfolio, addMonths(at, -index)),
  ).reduce((total, month) => total + month.result - month.tax, 0);

  return {
    equity,
    yearResultAfterTax,
    returnBp: equity > 0 ? Math.round((yearResultAfterTax * 10_000) / equity) : null,
  };
}

/**
 * Every item that counts in a month's household budget: the entered ones, each loan's
 * term (once the assets are there) and the rentals' empty months and one-off costs.
 */
export function householdItems(
  items: BudgetItem[],
  portfolio: Portfolio | undefined,
  events: RentalEvent[],
  at: YearMonth,
): BudgetItem[] {
  return withRentalEvents([...items, ...(portfolio ? loanItems(portfolio, at) : [])], events, at);
}
