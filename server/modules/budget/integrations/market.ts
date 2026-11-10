import { z } from "zod";
import {
  type InstrumentKind,
  type PricePoint,
} from "../../../../src/modules/budget/domain/market.js";

/** A search hit or a looked-up instrument, before it is stored. */
export type Quote = { symbol: string; name: string; currency: string; kind: InstrumentKind };

/**
 * Where prices come from, behind one interface so a provider that stops answering can be
 * swapped for another without touching the rest.
 */
export type PriceProvider = {
  /** Shares, funds and ETFs matching a name, ticker or ISIN. */
  search: (query: string) => Promise<Quote[]>;
  /** One instrument by its symbol, or null if the provider has no such thing. */
  quote: (symbol: string) => Promise<Quote | null>;
  /** Daily closes from a date (YYYY-MM-DD) to today, oldest first. */
  closes: (symbol: string, from: string) => Promise<PricePoint[]>;
};

/** Exchange rates, NOK per one unit of a currency, daily from a date. */
export type RateProvider = (currency: string, from: string) => Promise<PricePoint[]>;

const YAHOO = "https://query1.finance.yahoo.com";
// Yahoo answers 429 to requests without a browser-like user agent.
const HEADERS = { "user-agent": "Mozilla/5.0 (tyldum.app)" };
const TIMEOUT_MS = 10_000;

const YAHOO_KINDS: Record<string, InstrumentKind> = {
  EQUITY: "stock",
  MUTUALFUND: "fund",
  ETF: "etf",
};

const searchBody = z.object({
  quotes: z
    .array(
      z.object({
        symbol: z.string(),
        quoteType: z.string().optional(),
        shortname: z.string().optional(),
        longname: z.string().optional(),
      }),
    )
    .default([]),
});

const chartBody = z.object({
  chart: z.object({
    result: z
      .array(
        z.object({
          meta: z.object({
            symbol: z.string(),
            currency: z.string().nullish(),
            instrumentType: z.string().nullish(),
            longName: z.string().nullish(),
            shortName: z.string().nullish(),
            exchangeTimezoneName: z.string().nullish(),
            regularMarketPrice: z.number().nullish(),
            regularMarketTime: z.number().nullish(),
          }),
          timestamp: z.array(z.number()).optional(),
          indicators: z.object({
            quote: z.array(z.object({ close: z.array(z.number().nullable()).optional() })),
          }),
        }),
      )
      .nullable(),
  }),
});

type Chart = NonNullable<z.infer<typeof chartBody>["chart"]["result"]>[number];

/**
 * Yahoo Finance's unofficial endpoints: Oslo Børs and US shares, and Norwegian funds' NAV
 * under Morningstar ids ("0P0000PS3V.IR"). No key, but no promise either.
 */
export function yahooPrices(fetchImpl: typeof fetch = fetch): PriceProvider {
  async function get(url: string): Promise<unknown> {
    const response = await fetchImpl(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    // An unknown symbol is a 404 with a JSON error body; treat it as "nothing".
    if (response.status === 404) {
      return { chart: { result: null } };
    }

    if (!response.ok) {
      throw new Error(`Yahoo answered ${response.status}`);
    }

    return response.json();
  }

  async function chart(symbol: string, query: string): Promise<Chart | null> {
    const body = chartBody.parse(
      await get(`${YAHOO}/v8/finance/chart/${encodeURIComponent(symbol)}?${query}`),
    );

    return body.chart.result?.[0] ?? null;
  }

  return {
    async search(query) {
      const body = searchBody.parse(
        await get(
          `${YAHOO}/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=10&newsCount=0`,
        ),
      );
      const hits = body.quotes.filter((hit) => YAHOO_KINDS[hit.quoteType ?? ""] !== undefined);
      // Search hits carry no currency, and funds no name: ask for each.
      const quotes = await Promise.all(hits.slice(0, 6).map((hit) => this.quote(hit.symbol)));

      return quotes.filter((quote): quote is Quote => quote !== null);
    },

    async quote(symbol) {
      const result = await chart(symbol, "range=1d&interval=1d");

      return result === null ? null : toQuote(result);
    },

    async closes(symbol, from) {
      const period1 = Math.floor(Date.parse(`${from}T00:00:00Z`) / 1000);
      const period2 = Math.floor(Date.now() / 1000);
      const result = await chart(symbol, `period1=${period1}&period2=${period2}&interval=1d`);

      // A symbol held but no longer known (delisted, renamed): a failure, not "no closes".
      if (result === null) {
        throw new Error(`Yahoo does not know ${symbol}`);
      }

      return parseCloses(result);
    },
  };
}

function toQuote(result: Chart): Quote | null {
  const kind = YAHOO_KINDS[result.meta.instrumentType ?? ""];
  const name = result.meta.longName ?? result.meta.shortName;
  const currency = result.meta.currency;

  // Pence ("GBp") and the like would need scaling; a three-letter upper-case code is a
  // currency Norges Bank can convert.
  if (kind === undefined || !name || !currency || !/^[A-Z]{3}$/.test(currency)) {
    return null;
  }

  return { symbol: result.meta.symbol, name, currency, kind };
}

/**
 * Closes by trading day. Yahoo stamps each with the session's opening time; the day is
 * read in the exchange's own time zone so a US close is not dated the day before.
 *
 * The daily bars can trail: for Oslo-listed shares the evening's run on 2026-10-16 stored
 * the day before's close. The quote (`regularMarketPrice` at `regularMarketTime`) is the
 * latest price Yahoo has, so it is taken as the close for its own day and wins over a
 * bar that is late or not final yet.
 */
export function parseCloses(result: Chart): PricePoint[] {
  const timeZone = result.meta.exchangeTimezoneName ?? "UTC";
  const day = new Intl.DateTimeFormat("en-CA", { timeZone });
  const closes = result.indicators.quote[0]?.close ?? [];
  const byDate = new Map<string, number>();

  (result.timestamp ?? []).forEach((seconds, index) => {
    const close = closes[index];

    if (close !== null && close !== undefined && close > 0) {
      byDate.set(day.format(seconds * 1000), close);
    }
  });

  const { regularMarketPrice: price, regularMarketTime: time } = result.meta;
  const latest = [...byDate.keys()].reduce((last, date) => (date > last ? date : last), "");

  // Only the bars' last day or later: an old quote must not overwrite a newer bar.
  if (
    typeof price === "number" &&
    price > 0 &&
    typeof time === "number" &&
    day.format(time * 1000) >= latest
  ) {
    byDate.set(day.format(time * 1000), price);
  }

  return [...byDate]
    .map(([date, value]) => ({ date, value }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

const NORGES_BANK = "https://data.norges-bank.no/api/data/EXR";

const sdmxBody = z.object({
  data: z.object({
    dataSets: z.array(
      z.object({
        series: z.record(
          z.string(),
          z.object({ observations: z.record(z.string(), z.array(z.string())) }),
        ),
      }),
    ),
    structure: z.object({
      dimensions: z.object({
        series: z.array(
          z.object({ id: z.string(), values: z.array(z.object({ id: z.string() })) }),
        ),
        observation: z.array(z.object({ values: z.array(z.object({ id: z.string() })) })),
      }),
      attributes: z
        .object({
          series: z.array(
            z.object({ id: z.string(), values: z.array(z.object({ id: z.string() })) }),
          ),
        })
        .optional(),
    }),
  }),
});

/**
 * Norges Bank's official daily rates (open data, no key), NOK per one unit. Some
 * currencies are quoted per 100 units (UNIT_MULT 2); those are divided back down.
 */
export function norgesBankRates(fetchImpl: typeof fetch = fetch): RateProvider {
  return async (currency, from) => {
    const response = await fetchImpl(
      `${NORGES_BANK}/B.${encodeURIComponent(currency)}.NOK.SP?format=sdmx-json&startPeriod=${from}&locale=en`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );

    if (response.status === 404) {
      return [];
    }

    if (!response.ok) {
      throw new Error(`Norges Bank answered ${response.status}`);
    }

    return parseRates(await response.json());
  };
}

export function parseRates(body: unknown): PricePoint[] {
  const { data } = sdmxBody.parse(body);
  const series = Object.values(data.dataSets[0]?.series ?? {})[0];
  const dates = data.structure.dimensions.observation[0]?.values ?? [];
  const unitMult = Number(
    data.structure.attributes?.series.find((attribute) => attribute.id === "UNIT_MULT")?.values[0]
      ?.id ?? 0,
  );
  const divisor = 10 ** unitMult;

  return Object.entries(series?.observations ?? {})
    .map(([index, [value]]) => ({
      date: dates[Number(index)]?.id ?? "",
      value: Number(value) / divisor,
    }))
    .filter((point) => point.date !== "" && Number.isFinite(point.value) && point.value > 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}
