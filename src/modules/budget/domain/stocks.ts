import { dayChange, type Instrument, marketValueOn, valuePositions } from "./market.js";
import type { Ore } from "./money.js";
import { applyShare, type Portfolio, type PortfolioAsset, shareBp, valueAt } from "./portfolio.js";
import type { Valuation } from "./estimate.js";
import { monthKey, type YearMonth } from "./year-month.js";

/**
 * Every share and fund account as one holding, "Aksjer og fond", for the overview.
 *
 * The accounts stay as they are; this only adds them up. Every figure is the user's share,
 * as in net worth, so instruments add up to their account and accounts to the total.
 */

export type StockPosition = {
  instrumentId: number;
  instrument: Instrument | undefined;
  units: number;
  /** Null when the instrument has no price yet. */
  valueOre: Ore | null;
  costOre: Ore;
  /** Since the close before the latest; null without two closes. */
  dayChangeOre: Ore | null;
  priceDate: string | null;
};

/** What a set of positions has returned and done today. */
export type Performance = {
  /** What the priced positions cost. */
  costOre: Ore;
  /** Value against cost over the priced positions; null when none is priced. */
  returnOre: Ore | null;
  /** Over the positions with two closes; null when none has. */
  dayChangeOre: Ore | null;
};

export type StockAccount = Performance & {
  asset: PortfolioAsset;
  /** What the account counts for in net worth this month: priced, or a typed value. */
  valuation: Valuation;
  positions: StockPosition[];
};

export type StockHoldings = Performance & {
  accounts: StockAccount[];
  /** The sum of the accounts' valuations: the holding's line in net worth. */
  valueOre: Ore;
};

function performance(positions: readonly StockPosition[]): Performance {
  const priced = positions.filter((position) => position.valueOre !== null);
  const changed = positions.filter((position) => position.dayChangeOre !== null);
  const costOre = priced.reduce((sum, position) => sum + position.costOre, 0);

  return {
    costOre,
    returnOre:
      priced.length === 0
        ? null
        : priced.reduce((sum, position) => sum + (position.valueOre ?? 0), 0) - costOre,
    dayChangeOre:
      changed.length === 0
        ? null
        : changed.reduce((sum, position) => sum + (position.dayChangeOre ?? 0), 0),
  };
}

export function isStockAccount(asset: PortfolioAsset): boolean {
  return asset.type === "stock";
}

/** The user's stock and fund accounts, or null when there are none. */
export function stockHoldings(portfolio: Portfolio, now: YearMonth): StockHoldings | null {
  const assets = portfolio.owned().filter(isStockAccount);

  if (assets.length === 0) {
    return null;
  }

  const accounts = assets.map((asset): StockAccount => {
    const bp = shareBp(asset);
    const share = (ore: Ore | null) => (ore === null ? null : applyShare(ore, bp));
    const positions = valuePositions(asset.trades ?? [], portfolio.today, portfolio.market).map(
      (position): StockPosition => ({
        instrumentId: position.instrumentId,
        instrument: position.instrument,
        units: position.units,
        valueOre: share(position.valueOre),
        costOre: applyShare(position.costOre, bp),
        dayChangeOre: share(dayChange(position, portfolio.market)),
        priceDate: position.priceDate,
      }),
    );

    return {
      asset,
      valuation: portfolio.shareOf(asset, now),
      positions,
      ...performance(positions),
    };
  });

  return {
    accounts,
    valueOre: accounts.reduce((sum, account) => sum + account.valuation.ore, 0),
    ...performance(accounts.flatMap((account) => account.positions)),
  };
}

/** Every day from one ISO date to another, both included. */
export function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];

  for (let day = Date.parse(`${from}T00:00:00Z`); ; day += 86_400_000) {
    const date = new Date(day).toISOString().slice(0, 10);

    if (date > to) {
      return days;
    }

    days.push(date);
  }
}

/**
 * What the accounts came to on each day, the user's share, null on days none had a value.
 *
 * An account with trades is priced at each day's closes (the last before a weekend
 * carries over it); before its first trade, or without a price, its typed value for the
 * month counts, as on the overview.
 */
export function dailyValues(
  portfolio: Portfolio,
  accounts: readonly PortfolioAsset[],
  days: readonly string[],
): (Ore | null)[] {
  return days.map((date) => {
    const at = { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
    let total: Ore | null = null;

    for (const asset of accounts) {
      const priced = asset.trades?.length
        ? marketValueOn(asset.trades, date, portfolio.market)
        : null;
      const typed = asset.values.some((value) => monthKey(value) <= monthKey(at))
        ? valueAt(asset, at)
        : null;
      const ore = priced?.ore ?? typed;

      if (ore !== null) {
        total = (total ?? 0) + applyShare(ore, shareBp(asset));
      }
    }

    return total;
  });
}
