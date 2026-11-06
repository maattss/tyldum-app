import type { Localized } from "../../../lib/i18n/locale.js";
import { type AssetType, assetType } from "./asset-type.js";
import { type Estimator, type IndexSeries, type Valuation, valuation } from "./estimate.js";
import type { LoanTerms } from "./loan.js";
import {
  EMPTY_MARKET,
  lastDayOf,
  type MarketData,
  marketValueAt,
  marketValueOn,
  type Trade,
} from "./market.js";
import type { Ore } from "./money.js";
import { type YearMonth, monthKey, todayIso } from "./year-month.js";

export type RecordedValue = YearMonth & { ore: Ore };

export type PortfolioAsset = {
  id: number;
  name: string;
  type: AssetType;
  /** The user's share in basis points (5500 is 55 %); the whole asset when absent. */
  ownershipShareBp?: number;
  /** What the whole asset was worth, whatever share of it the user owns. */
  values: readonly RecordedValue[];
  /** How to estimate between recorded values; null carries the last value forward. */
  estimator?: Estimator | null;
  /** A stock or fund account's trades; with any, months it is not recorded are priced. */
  trades?: readonly Trade[];
  /** A loan's terms: its balance is paid down between recorded values, and it budgets. */
  loan?: LoanTerms | null;
};

/** 100 % in basis points. */
export const WHOLE_SHARE_BP = 10_000;

/** The user's share of an asset in basis points. */
export function shareBp(asset: PortfolioAsset): number {
  return asset.ownershipShareBp ?? WHOLE_SHARE_BP;
}

/** Whether the user owns (or owes) only part of an asset. */
export function isPartlyOwned(asset: PortfolioAsset): boolean {
  return shareBp(asset) < WHOLE_SHARE_BP;
}

/** A share as a percentage for display and for the form: 5500 → "55", 3333 → "33,33". */
export function sharePercent(bp: number): string {
  return String(bp / 100).replace(".", ",");
}

/** A share of an amount, rounded to the øre. */
export function applyShare(ore: Ore, bp: number): Ore {
  return bp === WHOLE_SHARE_BP ? ore : Math.round((ore * bp) / WHOLE_SHARE_BP);
}

/**
 * Whether an asset keeps its own value up to date, so the month page need not ask for it:
 * priced from its trades, or moved on from its last value by a loan's terms or an
 * estimate. A typed value still overrides a loan or an estimate for its month.
 */
export function isAutomatic(asset: PortfolioAsset): boolean {
  if ((asset.trades?.length ?? 0) > 0) {
    return true;
  }

  // A loan or an estimate moves a value on; without one there is nothing to move.
  return asset.values.length > 0 && (Boolean(asset.loan) || Boolean(asset.estimator));
}

/**
 * Where an asset that could keep its own value is set up to, for one that does not yet:
 * a home's or car's estimate, or a loan's terms. Null for every other asset.
 */
export function automaticSetup(asset: PortfolioAsset): "estimate" | "loan" | null {
  if (isAutomatic(asset)) {
    return null;
  }

  if ((asset.type === "property" || asset.type === "car") && !asset.estimator) {
    return "estimate";
  }

  return (asset.type === "mortgage" || asset.type === "loan") && !asset.loan ? "loan" : null;
}

export type AllocationSlice = {
  type: AssetType;
  label: Localized;
  ore: Ore;
  seriesSlot: number;
};

/**
 * What an asset was worth in a month, carrying the last recorded value forward.
 *
 * A recorded value is a standing claim about worth, not a statement about one calendar
 * month: a house valued in March is still worth roughly that in August. Reading only the
 * exact month made net worth collapse to zero on the first of every month.
 *
 * Forward only, never backward. Before its first recorded value an asset did not exist as
 * far as the budget knows, so the honest answer is zero; back-filling would make a house bought
 * in June look owned all year.
 *
 * Independent of the order `values` arrive in, so no caller has to remember to sort.
 */
export function valueAt(asset: PortfolioAsset, at: YearMonth): Ore {
  const target = monthKey(at);
  let best: RecordedValue | undefined;

  for (const value of asset.values) {
    const key = monthKey(value);

    if (key <= target && (best === undefined || key > monthKey(best))) {
      best = value;
    }
  }

  return best?.ore ?? 0;
}

/**
 * The value actually recorded in one month, or null if none was.
 *
 * Deliberately not valueAt(). The month form prefills from this: a carried-forward figure
 * in an empty box would be saved back as though the user had typed it, and one unedited
 * visit to an old month would turn a guess into a record.
 */
export function recordedValueIn(asset: PortfolioAsset, at: YearMonth): Ore | null {
  const target = monthKey(at);

  return asset.values.find((value) => monthKey(value) === target)?.ore ?? null;
}

/**
 * Everything the user owns and owes, answering every net worth question from memory.
 *
 * The API loads assets with their values once; every figure on a page (tiles, twelve
 * chart points, allocation, group totals) is then computed here without another request.
 */
export class Portfolio {
  readonly all: readonly PortfolioAsset[];
  readonly indexes: IndexSeries;
  readonly market: MarketData;
  /** Today, YYYY-MM-DD: the month in progress is priced at the latest close, not its end. */
  readonly today: string;

  constructor(
    all: readonly PortfolioAsset[],
    indexes: IndexSeries = new Map(),
    market: MarketData = EMPTY_MARKET,
    today: string = todayIso(),
  ) {
    this.all = all;
    this.indexes = indexes;
    this.market = market;
    this.today = today;
  }

  /**
   * What the whole asset is worth in a month, and whether that figure was recorded,
   * carried forward or estimated.
   */
  valuationOf(asset: PortfolioAsset, at: YearMonth): Valuation {
    const base = valuation(
      asset.values,
      at,
      asset.estimator ?? null,
      this.indexes,
      asset.loan ?? null,
    );

    // An account with trades goes by its holdings: a typed value only stands in where
    // they cannot be priced (before the first trade, or a price not fetched yet).
    if (!asset.trades?.length) {
      return base;
    }

    const market = marketValueAt(asset.trades, at, this.market, this.today);

    return market === null ? base : { ore: market.ore, source: "market", asOf: market.asOf };
  }

  /**
   * The user's share of that valuation: what counts towards net worth. Every total below
   * is a sum of these.
   */
  shareOf(asset: PortfolioAsset, at: YearMonth): Valuation {
    const whole = this.valuationOf(asset, at);

    return { ...whole, ore: applyShare(whole.ore, shareBp(asset)) };
  }

  /** Whether any figure in a group for this month is an estimate, for labelling totals. */
  includesEstimates(assets: readonly PortfolioAsset[], at: YearMonth): boolean {
    return assets.some((asset) => this.valuationOf(asset, at).source === "estimated");
  }

  owned(): PortfolioAsset[] {
    return this.all.filter((asset) => !assetType(asset.type).isLiability);
  }

  owed(): PortfolioAsset[] {
    return this.all.filter((asset) => assetType(asset.type).isLiability);
  }

  private sumAt(assets: readonly PortfolioAsset[], at: YearMonth): Ore {
    return assets.reduce((total, asset) => total + this.shareOf(asset, at).ore, 0);
  }

  ownedTotal(at: YearMonth): Ore {
    return this.sumAt(this.owned(), at);
  }

  owedTotal(at: YearMonth): Ore {
    return this.sumAt(this.owed(), at);
  }

  /** Can be negative: owing more than you own is ordinary early in a mortgage. */
  netWorth(at: YearMonth): Ore {
    return this.ownedTotal(at) - this.owedTotal(at);
  }

  /**
   * Whether anything had been recorded by this month.
   *
   * Separates "worth nothing" from "not measured yet", which a chart must draw as a gap
   * rather than a plunge to zero.
   */
  hasAnyValueBy(at: YearMonth, assets: readonly PortfolioAsset[] = this.all): boolean {
    const target = monthKey(at);

    const end = lastDayOf(at);

    return assets.some(
      (asset) =>
        asset.values.some((value) => monthKey(value) <= target) ||
        (asset.trades ?? []).some((trade) => trade.date <= end),
    );
  }

  /**
   * Net worth for each month of a window, null where nothing had been recorded yet.
   */
  netWorthSeries(window: readonly YearMonth[]): (Ore | null)[] {
    return window.map((at) => (this.hasAnyValueBy(at) ? this.netWorth(at) : null));
  }

  /**
   * What an asset was worth on a day, or null before it had a value: an account with
   * trades at that day's closes, anything else at its valuation for the month (so a
   * home moves with each quarter's index, a loan with each term). The whole asset, or
   * with `share` the user's share of it.
   */
  valueOn(asset: PortfolioAsset, date: string, share = false): Ore | null {
    const at = { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
    const priced = asset.trades?.length
      ? marketValueOn(asset.trades, date < this.today ? date : this.today, this.market)
      : null;
    // Unpriced on the day (before the first trade), it is worth what was typed, never the
    // month's market value, which may rest on trades still to come.
    const typed = asset.trades?.length ? { ...asset, trades: [] } : asset;
    const ore =
      priced?.ore ?? (this.hasAnyValueBy(at, [typed]) ? this.valuationOf(typed, at).ore : null);

    return ore === null || !share ? ore : applyShare(ore, shareBp(asset));
  }

  /**
   * The user's share of a group on a day, liabilities counted against it; null on a day
   * none of the group had a value.
   */
  totalOn(assets: readonly PortfolioAsset[], date: string): Ore | null {
    let total: Ore | null = null;

    for (const asset of assets) {
      const ore = this.valueOn(asset, date, true);

      if (ore !== null) {
        total = (total ?? 0) + (assetType(asset.type).isLiability ? -ore : ore);
      }
    }

    return total;
  }

  /** The first day any of a group had a value: its first recorded month, or first trade. */
  firstDate(assets: readonly PortfolioAsset[]): string | null {
    const dates = assets.flatMap((asset) => [
      ...asset.values.map((value) => `${value.year}-${String(value.month).padStart(2, "0")}-01`),
      ...(asset.trades ?? []).map((trade) => trade.date),
    ]);

    return dates.length === 0 ? null : dates.reduce((first, date) => (date < first ? date : first));
  }

  /**
   * This month's owned value grouped by type, largest first, for the allocation bar.
   *
   * Assets only: a part-to-whole chart mixing what you own with what you owe has no
   * meaningful whole. Empty types are left out rather than drawn as zero-width slices.
   */
  allocation(at: YearMonth): AllocationSlice[] {
    const slices = new Map<AssetType, AllocationSlice>();

    for (const asset of this.owned()) {
      const { ore } = this.shareOf(asset, at);

      if (ore <= 0) {
        continue;
      }

      const { label, seriesSlot } = assetType(asset.type);
      const slice = slices.get(asset.type) ?? { type: asset.type, label, ore: 0, seriesSlot };

      slice.ore += ore;
      slices.set(asset.type, slice);
    }

    return [...slices.values()].sort((a, b) => b.ore - a.ore);
  }
}

/**
 * The change between the two most recent recorded points of a series.
 *
 * Recorded, not adjacent: with a gap in the history, comparing against the slot before
 * would report the entire net worth as this month's gain.
 */
export function latestChange(series: readonly (Ore | null)[]): Ore | null {
  const recorded = series.filter((value): value is Ore => value !== null);
  const [previous, latest] = recorded.slice(-2);

  return previous === undefined || latest === undefined ? null : latest - previous;
}

/**
 * The latest month a series moved, and by how much from the month before it: what home
 * shows as "since September". Months that only carried a value forward do not count, so a
 * month not yet recorded does not read as no change. Null when it never moved.
 */
export function lastMove(
  series: readonly (Ore | null)[],
): { delta: Ore; fromIndex: number } | null {
  for (let index = series.length - 1; index > 0; index -= 1) {
    const latest = series[index];
    const previous = series[index - 1];

    if (latest !== null && latest !== undefined && previous !== null && previous !== undefined) {
      if (latest !== previous) {
        return { delta: latest - previous, fromIndex: index - 1 };
      }
    }
  }

  return null;
}
