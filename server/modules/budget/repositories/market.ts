import { and, asc, eq, inArray, max, min, sql } from "drizzle-orm";
import type { TradeInput, TradeUpdateInput } from "../../../../src/modules/budget/contract.js";
import {
  type Instrument,
  neverOversold,
  type PricePoint,
  type Trade,
} from "../../../../src/modules/budget/domain/market.js";
import type { Database } from "../../../db/database.js";
import type { PriceProvider, Quote, RateProvider } from "../integrations/market.js";
import { assets, assetTrades, currencyRates, instrumentPrices, instruments } from "../schema.js";
import { ownedRow } from "../../../db/owned.js";

const tradeColumns = {
  id: assetTrades.id,
  assetId: assetTrades.assetId,
  instrumentId: assetTrades.instrumentId,
  date: assetTrades.date,
  side: assetTrades.side,
  units: assetTrades.units,
  amountOre: assetTrades.amountOre,
};

const instrumentColumns = {
  id: instruments.id,
  symbol: instruments.symbol,
  name: instruments.name,
  currency: instruments.currency,
  kind: instruments.kind,
};

/** Every trade in the given accounts, keyed by asset id, oldest first. */
export async function tradesFor(db: Database, assetIds: number[]): Promise<Map<number, Trade[]>> {
  const byAsset = new Map<number, Trade[]>();

  if (assetIds.length === 0) {
    return byAsset;
  }

  const rows = await db
    .select(tradeColumns)
    .from(assetTrades)
    .where(inArray(assetTrades.assetId, assetIds))
    .orderBy(asc(assetTrades.date), asc(assetTrades.id));

  for (const { assetId, ...trade } of rows) {
    byAsset.set(assetId, [...(byAsset.get(assetId) ?? []), trade]);
  }

  return byAsset;
}

/**
 * The instruments these trades name, with their closes and the rates for their
 * currencies, from the earliest trade on.
 *
 * Every close of the last year is sent, for the holdings' development day by day; before
 * that only each month's last, which is what a month is valued at. The day's change
 * needs the latest two, which the last year always holds.
 */
export async function marketFor(db: Database, trades: Iterable<Trade>) {
  const all = [...trades];
  const ids = [...new Set(all.map((trade) => trade.instrumentId))];

  if (ids.length === 0) {
    return { instruments: [], prices: [], rates: [] };
  }

  const from = all.reduce(
    (earliest, trade) => (trade.date < earliest ? trade.date : earliest),
    all[0]?.date ?? "",
  );
  const dailyFrom = new Date(Date.now() - 366 * 86_400_000).toISOString().slice(0, 10);
  const held = await db
    .select(instrumentColumns)
    .from(instruments)
    .where(inArray(instruments.id, ids));
  const currencies = [...new Set(held.map((instrument) => instrument.currency))].filter(
    (currency) => currency !== "NOK",
  );

  const [priceRows, rateRows] = await Promise.all([
    db
      .select({
        id: instrumentPrices.instrumentId,
        date: instrumentPrices.date,
        value: instrumentPrices.close,
      })
      .from(instrumentPrices)
      .where(
        and(
          inArray(instrumentPrices.instrumentId, ids),
          sql`${instrumentPrices.date} >= ${monthStart(from)}`,
        ),
      )
      .orderBy(asc(instrumentPrices.date)),
    currencies.length === 0
      ? Promise.resolve([])
      : db
          .select({
            id: currencyRates.currency,
            date: currencyRates.date,
            value: currencyRates.nok,
          })
          .from(currencyRates)
          .where(
            and(
              inArray(currencyRates.currency, currencies),
              // A week before, so a trade on a Monday has the Friday's rate.
              sql`${currencyRates.date} >= ${monthStart(from)}::date - 7`,
            ),
          )
          .orderBy(asc(currencyRates.date)),
  ]);

  return {
    instruments: held as Instrument[],
    prices: ids.map((id) => ({
      instrumentId: id,
      points: monthEnds(
        priceRows.filter((row) => row.id === id),
        dailyFrom,
      ),
    })),
    rates: currencies.map((currency) => ({
      currency,
      points: monthEnds(
        rateRows.filter((row) => row.id === currency),
        dailyFrom,
      ),
    })),
  };
}

function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/**
 * The last point of each month, every point from `dailyFrom` on, and the latest two
 * (for the day's change) whatever their dates; input oldest first.
 */
export function monthEnds(points: readonly PricePoint[], dailyFrom = "9999-12-31"): PricePoint[] {
  return points
    .filter(
      ({ date }, index) =>
        date >= dailyFrom ||
        index >= points.length - 2 ||
        points[index + 1]?.date.slice(0, 7) !== date.slice(0, 7),
    )
    .map(({ date, value }) => ({ date, value }));
}

/** An instrument by symbol, stored from the provider's quote the first time it is used. */
async function instrumentFor(db: Database, quote: Quote): Promise<Instrument> {
  const [row] = await db
    .insert(instruments)
    .values(quote)
    // Refresh the name in case the provider renamed it; the id stays.
    .onConflictDoUpdate({ target: instruments.symbol, set: { name: quote.name } })
    .returning(instrumentColumns);

  if (row === undefined) {
    throw new Error("Upsert returned no row");
  }

  return row as Instrument;
}

export type TradeResult =
  | { result: "saved"; trade: Trade; instrument: Instrument }
  | { result: "not_found" | "unknown_symbol" | "oversold" | "wrong_type" };

/**
 * Record a purchase or sale in one of the user's stock accounts. The symbol is looked up
 * with the provider (the first time), so only real instruments are stored. A sale of more
 * than is held at that date is refused.
 */
export async function addTrade(
  db: Database,
  userId: string,
  assetId: number,
  input: TradeInput,
  prices: PriceProvider,
): Promise<TradeResult> {
  const [asset] = await db
    .select({ type: assets.type })
    .from(assets)
    .where(ownedRow(assets, userId, assetId));

  if (asset === undefined) {
    return { result: "not_found" };
  }

  if (asset.type !== "stock") {
    return { result: "wrong_type" };
  }

  const [known] = await db
    .select(instrumentColumns)
    .from(instruments)
    .where(eq(instruments.symbol, input.symbol));
  const quote = known ?? (await prices.quote(input.symbol));

  if (quote === null) {
    return { result: "unknown_symbol" };
  }

  const instrument = known ? (known as Instrument) : await instrumentFor(db, quote as Quote);

  const existing = await db
    .select(tradeColumns)
    .from(assetTrades)
    .where(and(eq(assetTrades.assetId, assetId), eq(assetTrades.instrumentId, instrument.id)));
  // Entered last, so it sorts after any trade on the same day.
  const proposed = { ...input, id: Number.MAX_SAFE_INTEGER, instrumentId: instrument.id };

  if (!neverOversold([...existing, proposed])) {
    return { result: "oversold" };
  }

  const [created] = await db
    .insert(assetTrades)
    .values({ assetId, instrumentId: instrument.id, ...input })
    .returning(tradeColumns);

  if (created === undefined) {
    throw new Error("Insert returned no row");
  }

  const { assetId: _, ...trade } = created;

  return { result: "saved", trade, instrument };
}

/**
 * Delete one trade from one of the user's accounts. Refused (as "oversold") when it is a
 * purchase a later sale depends on.
 */
/**
 * Correct a trade's date, side, units or amount. Refused when the account would then sell
 * more than it holds on some day, as adding or deleting one is.
 */
export async function updateTrade(
  db: Database,
  userId: string,
  assetId: number,
  tradeId: number,
  input: TradeUpdateInput,
): Promise<{ result: "saved"; trade: Trade } | { result: "not_found" | "oversold" }> {
  const owned = await db
    .select(tradeColumns)
    .from(assetTrades)
    .innerJoin(assets, eq(assets.id, assetTrades.assetId))
    .where(and(eq(assetTrades.assetId, assetId), eq(assets.userId, userId)));

  const trade = owned.find((candidate) => candidate.id === tradeId);

  if (trade === undefined) {
    return { result: "not_found" };
  }

  const after = owned
    .filter((candidate) => candidate.instrumentId === trade.instrumentId)
    .map((candidate) => (candidate.id === tradeId ? { ...candidate, ...input } : candidate));

  if (!neverOversold(after)) {
    return { result: "oversold" };
  }

  const [updated] = await db
    .update(assetTrades)
    .set(input)
    .where(eq(assetTrades.id, tradeId))
    .returning(tradeColumns);

  if (updated === undefined) {
    return { result: "not_found" };
  }

  const { assetId: _, ...saved } = updated;

  return { result: "saved", trade: saved };
}

export async function deleteTrade(
  db: Database,
  userId: string,
  assetId: number,
  tradeId: number,
): Promise<"deleted" | "not_found" | "oversold"> {
  const owned = await db
    .select(tradeColumns)
    .from(assetTrades)
    .innerJoin(assets, eq(assets.id, assetTrades.assetId))
    .where(and(eq(assetTrades.assetId, assetId), eq(assets.userId, userId)));

  const trade = owned.find((candidate) => candidate.id === tradeId);

  if (trade === undefined) {
    return "not_found";
  }

  const rest = owned.filter(
    (candidate) => candidate.id !== tradeId && candidate.instrumentId === trade.instrumentId,
  );

  if (!neverOversold(rest)) {
    return "oversold";
  }

  await db.delete(assetTrades).where(eq(assetTrades.id, tradeId));

  return "deleted";
}

/**
 * Fetch and store closes and rates for every instrument somebody holds, from the day
 * after the last one stored (or a week before its first trade). Run daily by the cron,
 * and for one instrument right after a trade, so its value shows at once.
 *
 * One instrument failing does not stop the rest; failures are returned, not thrown.
 */
export async function refreshMarket(
  db: Database,
  prices: PriceProvider,
  rates: RateProvider,
  only?: number,
): Promise<{ instruments: number; closes: number; rates: number; failed: string[] }> {
  // Each side aggregated on its own before the join, not trades × closes rows.
  const firstTrades = db
    .select({
      instrumentId: assetTrades.instrumentId,
      firstTrade: min(assetTrades.date).as("first_trade"),
    })
    .from(assetTrades)
    .groupBy(assetTrades.instrumentId)
    .as("first_trades");
  const lastCloses = db
    .select({
      instrumentId: instrumentPrices.instrumentId,
      firstClose: min(instrumentPrices.date).as("first_close"),
      lastClose: max(instrumentPrices.date).as("last_close"),
    })
    .from(instrumentPrices)
    .groupBy(instrumentPrices.instrumentId)
    .as("last_closes");
  const held = await db
    .select({
      id: instruments.id,
      symbol: instruments.symbol,
      currency: instruments.currency,
      firstTrade: firstTrades.firstTrade,
      firstClose: lastCloses.firstClose,
      lastClose: lastCloses.lastClose,
    })
    .from(instruments)
    .innerJoin(firstTrades, eq(firstTrades.instrumentId, instruments.id))
    .leftJoin(lastCloses, eq(lastCloses.instrumentId, instruments.id))
    .where(only === undefined ? undefined : eq(instruments.id, only));

  const failed: string[] = [];
  let closes = 0;
  let rateCount = 0;

  for (const instrument of held) {
    const from = startFrom(
      backdated(instrument.firstTrade, instrument.firstClose) ? null : instrument.lastClose,
      instrument.firstTrade,
    );

    try {
      const points = await prices.closes(instrument.symbol, from);

      if (points.length > 0) {
        await db
          .insert(instrumentPrices)
          .values(
            points.map(({ date, value }) => ({ instrumentId: instrument.id, date, close: value })),
          )
          .onConflictDoUpdate({
            target: [instrumentPrices.instrumentId, instrumentPrices.date],
            set: { close: sql`excluded.close` },
          });
      }

      closes += points.length;
    } catch (error) {
      console.error(`Prices for ${instrument.symbol} failed:`, error);
      failed.push(instrument.symbol);
    }
  }

  // Each foreign currency from the earliest first trade among its instruments.
  const currencies = new Map<string, string | null>();

  for (const { currency, firstTrade } of held) {
    const known = currencies.get(currency);

    if (currency !== "NOK" && (known === undefined || (firstTrade ?? "") < (known ?? ""))) {
      currencies.set(currency, firstTrade);
    }
  }

  for (const [currency, firstTrade] of currencies) {
    const [stored] = await db
      .select({ first: min(currencyRates.date), latest: max(currencyRates.date) })
      .from(currencyRates)
      .where(eq(currencyRates.currency, currency));
    const latest = backdated(firstTrade, stored?.first ?? null) ? null : (stored?.latest ?? null);

    try {
      const points = await rates(currency, startFrom(latest, firstTrade));

      if (points.length > 0) {
        await db
          .insert(currencyRates)
          .values(points.map(({ date, value }) => ({ currency, date, nok: value })))
          .onConflictDoUpdate({
            target: [currencyRates.currency, currencyRates.date],
            set: { nok: sql`excluded.nok` },
          });
      }

      rateCount += points.length;
    } catch (error) {
      console.error(`Rates for ${currency} failed:`, error);
      failed.push(currency);
    }
  }

  return { instruments: held.length, closes, rates: rateCount, failed };
}

/**
 * Whether a trade has been entered or moved to before the first stored point, so the
 * history must be fetched again from that trade rather than carried on from the latest.
 */
function backdated(firstTrade: string | null, firstStored: string | null): boolean {
  return firstTrade !== null && firstStored !== null && firstTrade < firstStored;
}

/**
 * Where to fetch from: a few days back from the last stored point (a fund's NAV can be
 * revised the day after), or a week before the first trade, so that day has a price.
 */
function startFrom(lastStored: string | null, firstTrade: string | null): string {
  const base = lastStored ?? firstTrade ?? new Date().toISOString().slice(0, 10);
  const day = new Date(`${base}T00:00:00Z`);

  day.setUTCDate(day.getUTCDate() - 7);

  return day.toISOString().slice(0, 10);
}
