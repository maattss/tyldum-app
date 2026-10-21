import { describe, expect, test } from "vite-plus/test";
import {
  dayChange,
  type Instrument,
  type MarketData,
  type Trade,
  valuePositions,
} from "./market.js";
import { kr } from "./money.js";
import { Portfolio, type PortfolioAsset } from "./portfolio.js";
import { stockHoldings } from "./stocks.js";
import { daysBetween } from "./timeline.js";

const bank: Instrument = {
  id: 1,
  symbol: "SBNOR.OL",
  name: "Sparebanken Norge",
  currency: "NOK",
  kind: "stock",
};
const tesla: Instrument = { id: 2, symbol: "TSLA", name: "Tesla", currency: "USD", kind: "stock" };
const fund: Instrument = {
  id: 3,
  symbol: "0P0000PS3V.IR",
  name: "Indeksfond",
  currency: "NOK",
  kind: "fund",
};

let nextId = 1;

function trade(instrument: Instrument, date: string, units: number, kroner: number): Trade {
  return {
    id: nextId++,
    instrumentId: instrument.id,
    date,
    side: "buy",
    units,
    amountOre: kr(kroner),
  };
}

const market: MarketData = {
  instruments: new Map([bank, tesla, fund].map((instrument) => [instrument.id, instrument])),
  prices: new Map([
    [
      bank.id,
      [
        { date: "2026-09-30", value: 190 },
        { date: "2026-10-19", value: 198 },
        { date: "2026-10-20", value: 200 },
      ],
    ],
    [
      tesla.id,
      [
        { date: "2026-09-30", value: 400 },
        { date: "2026-10-16", value: 380 },
        { date: "2026-10-19", value: 390 },
      ],
    ],
    // A fund with only one price so far.
    [fund.id, [{ date: "2026-10-19", value: 150 }]],
  ]),
  rates: new Map([
    [
      "USD",
      [
        { date: "2026-09-30", value: 10 },
        { date: "2026-10-16", value: 10 },
        { date: "2026-10-19", value: 9.5 },
      ],
    ],
  ]),
};

const today = "2026-10-20";
const october = { year: 2026, month: 10 };

describe("dayChange", () => {
  test("compares the latest close with the one before, each at its own rate", () => {
    const [nok, usd] = valuePositions(
      [trade(bank, "2026-09-01", 100, 18_000), trade(tesla, "2026-09-01", 2, 7_000)],
      today,
      market,
    );

    expect(nok && dayChange(nok, market)).toBe(kr(100 * (200 - 198)));
    expect(usd && dayChange(usd, market)).toBe(kr(2 * 390 * 9.5 - 2 * 380 * 10));
  });

  test("is null with a single close", () => {
    const [position] = valuePositions([trade(fund, "2026-10-01", 10, 1_400)], today, market);

    expect(position && dayChange(position, market)).toBeNull();
  });
});

describe("stockHoldings", () => {
  const ask: PortfolioAsset = {
    id: 10,
    name: "Aksjesparekonto",
    type: "stock",
    values: [],
    trades: [trade(bank, "2026-09-01", 100, 18_000), trade(tesla, "2026-09-01", 2, 7_000)],
  };
  // Half owned, so every figure counts at half.
  const funds: PortfolioAsset = {
    id: 11,
    name: "Fondskonto",
    type: "stock",
    ownershipShareBp: 5_000,
    values: [],
    trades: [trade(fund, "2026-10-01", 10, 1_400)],
  };
  const house: PortfolioAsset = {
    id: 12,
    name: "Huset",
    type: "property",
    values: [{ year: 2026, month: 1, ore: kr(4_000_000) }],
  };

  test("adds every share and fund account into one holding, at the user's share", () => {
    const holdings = stockHoldings(
      new Portfolio([ask, house, funds], new Map(), market, today),
      october,
    );
    const askValue = kr(100 * 200 + 2 * 390 * 9.5);

    expect(holdings?.accounts.map((account) => account.asset.name)).toEqual([
      "Aksjesparekonto",
      "Fondskonto",
    ]);
    expect(holdings?.valueOre).toBe(askValue + kr(750));
    expect(holdings?.costOre).toBe(kr(25_000 + 700));
    expect(holdings?.returnOre).toBe(askValue - kr(25_000) + kr(750 - 700));
    // The fund has one close, so only the account with two counts today.
    expect(holdings?.dayChangeOre).toBe(kr(200) + kr(2 * 390 * 9.5 - 2 * 380 * 10));
    expect(holdings?.accounts[1]?.positions[0]?.valueOre).toBe(kr(750));
  });

  test("is null without a share or fund account", () => {
    expect(stockHoldings(new Portfolio([house], new Map(), market, today), october)).toBeNull();
  });
});

describe("Portfolio.totalOn for stock accounts", () => {
  test("prices each day at its closes, carrying the last over days without one", () => {
    const account: PortfolioAsset = {
      id: 20,
      name: "Aksjesparekonto",
      type: "stock",
      values: [{ year: 2026, month: 9, ore: kr(10_000) }],
      trades: [trade(bank, "2026-10-19", 100, 19_800)],
    };
    const portfolio = new Portfolio([account], new Map(), market, today);
    const days = daysBetween("2026-10-18", "2026-10-21");

    expect(days).toEqual(["2026-10-18", "2026-10-19", "2026-10-20", "2026-10-21"]);
    // Before the first trade the typed value stands; then 198, 200, and 200 carried.
    expect(days.map((day) => portfolio.totalOn([account], day))).toEqual([
      kr(10_000),
      kr(19_800),
      kr(20_000),
      kr(20_000),
    ]);
  });

  test("is null before any account had a value", () => {
    const account: PortfolioAsset = {
      id: 21,
      name: "Fond",
      type: "stock",
      values: [],
      trades: [trade(bank, "2026-10-20", 1, 200)],
    };
    const portfolio = new Portfolio([account], new Map(), market, today);

    expect(["2026-10-19", "2026-10-20"].map((day) => portfolio.totalOn([account], day))).toEqual([
      null,
      kr(200),
    ]);
  });
});
