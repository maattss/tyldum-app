import { describe, expect, test } from "vite-plus/test";
import { norgesBankRates, parseRates, yahooPrices } from "./market.js";

/** Shaped after Yahoo's chart endpoint, trimmed to what the parser reads. */
function chart(meta: Record<string, unknown>, timestamp: number[], close: (number | null)[]) {
  return { chart: { result: [{ meta, timestamp, indicators: { quote: [{ close }] } }] } };
}

const tesla = chart(
  {
    symbol: "TSLA",
    currency: "USD",
    instrumentType: "EQUITY",
    longName: "Tesla, Inc.",
    exchangeTimezoneName: "America/New_York",
  },
  // 8 and 9 October 2026, 09:30 in New York.
  [1791466200, 1791552600],
  [375, 382.7],
);

function fakeFetch(body: unknown, status = 200): typeof fetch {
  return async () => new Response(JSON.stringify(body), { status });
}

describe("yahooPrices", () => {
  test("reads closes by the exchange's own date, skipping days without one", async () => {
    const fund = chart(
      {
        symbol: "0P0000PS3V.IR",
        currency: "NOK",
        instrumentType: "MUTUALFUND",
        longName: "DNB Global Index A",
        exchangeTimezoneName: "Europe/Dublin",
      },
      // 08:00 in Dublin on 8 and 9 October; the NAV for the 9th is not out yet.
      [1791442800, 1791529200],
      [874.58, null],
    );

    expect(await yahooPrices(fakeFetch(tesla)).closes("TSLA", "2026-10-01")).toEqual([
      { date: "2026-10-08", value: 375 },
      { date: "2026-10-09", value: 382.7 },
    ]);
    expect(await yahooPrices(fakeFetch(fund)).closes("0P0000PS3V.IR", "2026-10-01")).toEqual([
      { date: "2026-10-08", value: 874.58 },
    ]);
  });

  test("the quote is the close for its day when the bars trail it", async () => {
    const meta = {
      symbol: "OUTLT.OL",
      currency: "NOK",
      instrumentType: "EQUITY",
      longName: "Outlet Group",
      exchangeTimezoneName: "Europe/Oslo",
    };
    // Bars for 15 October only, 09:00 in Oslo; the quote at 16:25 on the 16th.
    const late = chart(
      { ...meta, regularMarketPrice: 21.4, regularMarketTime: 1792160700 },
      [1792047600],
      [20.9],
    );
    // A quote older than the last bar leaves the bars alone.
    const stale = chart(
      { ...meta, regularMarketPrice: 19, regularMarketTime: 1791988200 },
      [1792047600],
      [20.9],
    );

    expect(await yahooPrices(fakeFetch(late)).closes("OUTLT.OL", "2026-10-01")).toEqual([
      { date: "2026-10-15", value: 20.9 },
      { date: "2026-10-16", value: 21.4 },
    ]);
    expect(await yahooPrices(fakeFetch(stale)).closes("OUTLT.OL", "2026-10-01")).toEqual([
      { date: "2026-10-15", value: 20.9 },
    ]);
  });

  test("a quote names the instrument, its currency and kind; an unknown symbol is null", async () => {
    expect(await yahooPrices(fakeFetch(tesla)).quote("TSLA")).toEqual({
      symbol: "TSLA",
      name: "Tesla, Inc.",
      currency: "USD",
      kind: "stock",
    });
    expect(await yahooPrices(fakeFetch({ chart: { result: null } }, 404)).quote("NOPE")).toBeNull();
  });

  test("refuses prices in pence, which would need scaling", async () => {
    const pence = chart(
      { symbol: "VOD.L", currency: "GBp", instrumentType: "EQUITY", longName: "Vodafone" },
      [],
      [],
    );

    expect(await yahooPrices(fakeFetch(pence)).quote("VOD.L")).toBeNull();
  });

  test("a provider error is thrown, not read as no prices", async () => {
    await expect(yahooPrices(fakeFetch({}, 429)).closes("TSLA", "2026-10-01")).rejects.toThrow(
      "429",
    );
  });

  test("closes for a symbol Yahoo does not know fail, though a quote for it is null", async () => {
    const unknown = { chart: { result: null, error: { code: "Not Found" } } };

    await expect(yahooPrices(fakeFetch(unknown, 404)).closes("GONE", "2026-10-01")).rejects.toThrow(
      "GONE",
    );
    expect(await yahooPrices(fakeFetch(unknown, 404)).quote("GONE")).toBeNull();
  });
});

/** Shaped after Norges Bank's SDMX-JSON, trimmed to what the parser reads. */
function sdmx(unitMult: string, observations: Record<string, [string]>, dates: string[]) {
  return {
    data: {
      dataSets: [{ series: { "0:0:0:0": { observations } } }],
      structure: {
        dimensions: {
          series: [{ id: "BASE_CUR", values: [{ id: "JPY" }] }],
          observation: [{ values: dates.map((id) => ({ id })) }],
        },
        attributes: { series: [{ id: "UNIT_MULT", values: [{ id: unitMult }] }] },
      },
    },
  };
}

describe("Norges Bank rates", () => {
  test("NOK per one unit, also for currencies quoted per hundred", () => {
    expect(parseRates(sdmx("0", { "0": ["9.5623"] }, ["2026-10-09"]))).toEqual([
      { date: "2026-10-09", value: 9.5623 },
    ]);
    expect(parseRates(sdmx("2", { "0": ["6.0423"] }, ["2026-10-09"]))).toEqual([
      { date: "2026-10-09", value: 0.060423 },
    ]);
  });

  test("an unknown currency is no rates", async () => {
    expect(await norgesBankRates(fakeFetch({}, 404))("XXX", "2026-10-01")).toEqual([]);
  });
});
