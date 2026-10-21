import type { Ore } from "./money.js";
import { addMonths, type YearMonth } from "./year-month.js";

/**
 * Stock and fund accounts valued from market prices.
 *
 * An account's holdings are the sum of its trades, so the units held in any month are
 * known, and a purchase in November does not change what October was worth. The value
 * for a month is units × the last close on or before the month's last day × that day's
 * currency rate. Prices and rates are fetched by a daily cron and stored, so pages never
 * wait on a provider.
 */

export const INSTRUMENT_KINDS = ["stock", "fund", "etf"] as const;

export type InstrumentKind = (typeof INSTRUMENT_KINDS)[number];

export type Instrument = {
  id: number;
  /** The price provider's symbol: "SBNOR.OL", "TSLA", "0P0000PS3V.IR". */
  symbol: string;
  name: string;
  /** ISO 4217; NOK, or a currency Norges Bank publishes a rate for. */
  currency: string;
  kind: InstrumentKind;
};

export type TradeSide = "buy" | "sell";

export type Trade = {
  id: number;
  instrumentId: number;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  side: TradeSide;
  /** Always positive; the side says which way. Funds trade in fractions of a unit. */
  units: number;
  /** In kroner, what was paid including fees (buy) or received after fees (sell). */
  amountOre: Ore;
};

/** A close (or a currency rate) on a day. */
export type PricePoint = { date: string; value: number };

export type MarketData = {
  instruments: ReadonlyMap<number, Instrument>;
  /** Closes by instrument id, oldest first. */
  prices: ReadonlyMap<number, readonly PricePoint[]>;
  /** NOK per unit of a currency, by currency code, oldest first. */
  rates: ReadonlyMap<string, readonly PricePoint[]>;
};

export const EMPTY_MARKET: MarketData = {
  instruments: new Map(),
  prices: new Map(),
  rates: new Map(),
};

/** The last day of a month as an ISO date: { 2026, 2 } → "2026-02-28". */
export function lastDayOf(at: YearMonth): string {
  const next = addMonths(at, 1);
  const day = new Date(Date.UTC(next.year, next.month - 1, 0));

  return day.toISOString().slice(0, 10);
}

/** The latest point on or before a date, or undefined if there is none yet. */
export function pointOnOrBefore(
  series: readonly PricePoint[],
  date: string,
): PricePoint | undefined {
  let best: PricePoint | undefined;

  for (const point of series) {
    if (point.date <= date && (best === undefined || point.date > best.date)) {
      best = point;
    }
  }

  return best;
}

function byDate(a: Trade, b: Trade): number {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id;
}

/** What one instrument in an account comes to, after every trade up to a date. */
export type Position = {
  instrumentId: number;
  units: number;
  /** Average cost: a sale takes out its share of the cost, at the average price paid. */
  costOre: Ore;
};

/**
 * Positions after every trade on or before a date, instruments with no units left
 * dropped. Trades on the same day apply in the order they were entered.
 */
export function positionsOn(trades: readonly Trade[], date: string): Position[] {
  const positions = new Map<number, Position>();

  for (const trade of [...trades].sort(byDate)) {
    if (trade.date > date) {
      break;
    }

    const position = positions.get(trade.instrumentId) ?? {
      instrumentId: trade.instrumentId,
      units: 0,
      costOre: 0,
    };

    if (trade.side === "buy") {
      position.units += trade.units;
      position.costOre += trade.amountOre;
    } else {
      const sold = position.units === 0 ? 1 : Math.min(trade.units / position.units, 1);

      position.costOre = Math.round(position.costOre * (1 - sold));
      position.units = Math.max(position.units - trade.units, 0);
    }

    positions.set(trade.instrumentId, position);
  }

  // Floating point leaves dust after selling everything in fractions.
  return [...positions.values()].filter((position) => position.units > 1e-9);
}

/**
 * Whether a list of trades never sells more of an instrument than is held at the time.
 */
export function neverOversold(trades: readonly Trade[]): boolean {
  const held = new Map<number, number>();

  for (const trade of [...trades].sort(byDate)) {
    const units =
      (held.get(trade.instrumentId) ?? 0) + (trade.side === "buy" ? 1 : -1) * trade.units;

    if (units < -1e-9) {
      return false;
    }

    held.set(trade.instrumentId, units);
  }

  return true;
}

/** One position valued on a date, or without a value when no price is known yet. */
export type ValuedPosition = Position & {
  instrument: Instrument | undefined;
  /** In kroner; null when the instrument has no price (or its currency no rate) yet. */
  valueOre: Ore | null;
  /** The day of the close used, which can be older than the date asked for. */
  priceDate: string | null;
};

/** Every position on a date, valued in kroner at the latest close and rate by then. */
export function valuePositions(
  trades: readonly Trade[],
  date: string,
  market: MarketData,
): ValuedPosition[] {
  return positionsOn(trades, date).map((position) => {
    const instrument = market.instruments.get(position.instrumentId);
    const close = pointOnOrBefore(market.prices.get(position.instrumentId) ?? [], date);
    const rate =
      instrument?.currency === "NOK"
        ? 1
        : pointOnOrBefore(market.rates.get(instrument?.currency ?? "") ?? [], date)?.value;

    return {
      ...position,
      instrument,
      valueOre:
        close === undefined || rate === undefined
          ? null
          : Math.round(position.units * close.value * rate * 100),
      priceDate: close?.date ?? null,
    };
  });
}

export type MarketValue = {
  ore: Ore;
  /** The oldest close the value rests on, so a stale price can be pointed out. */
  asOf: string;
};

/**
 * What an account's holdings were worth at the end of a month (or today, for the month
 * in progress), or null when it held nothing by then or a held instrument has no price
 * yet. Null leaves the month to the recorded values, as before there were trades.
 */
export function marketValueAt(
  trades: readonly Trade[],
  at: YearMonth,
  market: MarketData,
  today: string,
): MarketValue | null {
  const end = lastDayOf(at);

  return marketValueOn(trades, end < today ? end : today, market);
}

/**
 * What an account's holdings were worth on a day, at the latest closes by then, or null
 * when it held nothing or a held instrument has no price yet.
 */
export function marketValueOn(
  trades: readonly Trade[],
  date: string,
  market: MarketData,
): MarketValue | null {
  const positions = valuePositions(trades, date, market);

  if (positions.length === 0) {
    return null;
  }

  let ore = 0;
  let asOf = date;

  for (const position of positions) {
    if (position.valueOre === null || position.priceDate === null) {
      return null;
    }

    ore += position.valueOre;
    asOf = position.priceDate < asOf ? position.priceDate : asOf;
  }

  return { ore, asOf };
}

/**
 * A position's change since the close before its latest: today's change once the day's
 * price is in, and the last trading day's on a weekend. On the units held now, so a buy
 * today counts as though held at yesterday's close. Null without two closes (or a rate
 * for the earlier one).
 */
export function dayChange(position: ValuedPosition, market: MarketData): Ore | null {
  if (position.valueOre === null || position.priceDate === null) {
    return null;
  }

  const latest = position.priceDate;
  const series = market.prices.get(position.instrumentId) ?? [];
  let previous: PricePoint | undefined;

  for (const point of series) {
    if (point.date < latest && (previous === undefined || point.date > previous.date)) {
      previous = point;
    }
  }

  const currency = position.instrument?.currency;
  const rate =
    currency === "NOK"
      ? 1
      : previous && pointOnOrBefore(market.rates.get(currency ?? "") ?? [], previous.date)?.value;

  if (previous === undefined || rate === undefined) {
    return null;
  }

  return position.valueOre - Math.round(position.units * previous.value * rate * 100);
}

/**
 * The trade that takes a position from the units held to the units wanted, or null when
 * they are the same. Rounded to millionths, as fund units are, so floating point dust
 * never becomes a trade.
 */
export function adjustment(
  held: number,
  wanted: number,
): { side: TradeSide; units: number } | null {
  const units = Math.round(Math.abs(wanted - held) * 1e6) / 1e6;

  return units === 0 ? null : { side: wanted > held ? "buy" : "sell", units };
}
