import { describe, expect, test } from "vite-plus/test";
import {
  adjustment,
  type Instrument,
  lastDayOf,
  type MarketData,
  marketValueAt,
  neverOversold,
  positionsOn,
  type Trade,
  valuePositions,
} from "./market.js";
import { kr } from "./money.js";
import { Portfolio, type PortfolioAsset } from "./portfolio.js";

const bank: Instrument = {
  id: 1,
  symbol: "SBNOR.OL",
  name: "Sparebanken Norge",
  currency: "NOK",
  kind: "stock",
};
const tesla: Instrument = { id: 2, symbol: "TSLA", name: "Tesla", currency: "USD", kind: "stock" };

let nextId = 1;

function trade(
  instrument: Instrument,
  date: string,
  side: Trade["side"],
  units: number,
  kroner: number,
): Trade {
  return { id: nextId++, instrumentId: instrument.id, date, side, units, amountOre: kr(kroner) };
}

const market: MarketData = {
  instruments: new Map([
    [bank.id, bank],
    [tesla.id, tesla],
  ]),
  prices: new Map([
    [
      bank.id,
      [
        { date: "2026-09-30", value: 190 },
        { date: "2026-10-09", value: 197 },
        { date: "2026-10-30", value: 200 },
      ],
    ],
    [
      tesla.id,
      [
        { date: "2026-09-30", value: 400 },
        { date: "2026-10-09", value: 380 },
      ],
    ],
  ]),
  rates: new Map([
    [
      "USD",
      [
        { date: "2026-09-30", value: 10 },
        { date: "2026-10-09", value: 9.5 },
      ],
    ],
  ]),
};

describe("lastDayOf", () => {
  test("knows month lengths and leap years", () => {
    expect(lastDayOf({ year: 2026, month: 10 })).toBe("2026-10-31");
    expect(lastDayOf({ year: 2028, month: 2 })).toBe("2028-02-29");
    expect(lastDayOf({ year: 2026, month: 12 })).toBe("2026-12-31");
  });
});

describe("positionsOn", () => {
  test("adds buys and takes a sale's share of the cost at the average price", () => {
    const trades = [
      trade(bank, "2026-01-10", "buy", 100, 15_000),
      trade(bank, "2026-03-10", "buy", 100, 25_000),
      trade(bank, "2026-05-10", "sell", 50, 12_000),
    ];

    expect(positionsOn(trades, "2026-04-01")).toEqual([
      { instrumentId: bank.id, units: 200, costOre: kr(40_000) },
    ]);
    expect(positionsOn(trades, "2026-06-01")).toEqual([
      { instrumentId: bank.id, units: 150, costOre: kr(30_000) },
    ]);
  });

  test("drops a position sold in full, even in fractions", () => {
    const trades = [
      trade(bank, "2026-01-10", "buy", 0.1, 10),
      trade(bank, "2026-01-11", "buy", 0.2, 20),
      trade(bank, "2026-02-10", "sell", 0.3, 40),
    ];

    expect(positionsOn(trades, "2026-03-01")).toEqual([]);
  });
});

describe("neverOversold", () => {
  test("refuses a sale of more than is held at the time", () => {
    const buy = trade(bank, "2026-03-01", "buy", 10, 2_000);

    expect(neverOversold([buy, trade(bank, "2026-04-01", "sell", 10, 2_100)])).toBe(true);
    expect(neverOversold([buy, trade(bank, "2026-02-01", "sell", 5, 1_000)])).toBe(false);
  });
});

describe("valuePositions", () => {
  test("converts a foreign close with the rate on the same day", () => {
    const [position] = valuePositions(
      [trade(tesla, "2026-09-01", "buy", 5, 20_000)],
      "2026-10-09",
      market,
    );

    expect(position?.valueOre).toBe(kr(5 * 380 * 9.5));
    expect(position?.priceDate).toBe("2026-10-09");
  });
});

describe("marketValueAt", () => {
  const trades = [
    trade(bank, "2026-09-15", "buy", 1_000, 180_000),
    trade(tesla, "2026-10-05", "buy", 5, 19_000),
  ];

  test("values each month at its last close, with the units held then", () => {
    // September: only the bank shares, at 30 September's close.
    expect(marketValueAt(trades, { year: 2026, month: 9 }, market, "2026-10-12")).toEqual({
      ore: kr(190_000),
      asOf: "2026-09-30",
    });
  });

  test("prices the month in progress at the latest close, and says how old the oldest is", () => {
    expect(marketValueAt(trades, { year: 2026, month: 10 }, market, "2026-10-12")).toEqual({
      ore: kr(197_000 + 5 * 380 * 9.5),
      asOf: "2026-10-09",
    });
  });

  test("is null before the first trade, and when a held instrument has no price", () => {
    expect(marketValueAt(trades, { year: 2026, month: 8 }, market, "2026-10-12")).toBeNull();

    const unpriced = [trade({ ...bank, id: 99 }, "2026-09-01", "buy", 1, 100)];
    expect(marketValueAt(unpriced, { year: 2026, month: 9 }, market, "2026-10-12")).toBeNull();
  });
});

describe("Portfolio with trades", () => {
  const account: PortfolioAsset = {
    id: 1,
    name: "Aksjer (ASK)",
    type: "stock",
    values: [{ year: 2026, month: 9, ore: kr(185_000) }],
    trades: [trade(bank, "2026-09-15", "buy", 1_000, 180_000)],
  };
  const portfolio = new Portfolio([account], new Map(), market, "2026-10-12");

  test("the holdings win over a value typed for the month", () => {
    expect(portfolio.valuationOf(account, { year: 2026, month: 9 })).toEqual({
      ore: kr(190_000),
      source: "market",
      asOf: "2026-09-30",
    });
  });

  test("a typed value stands in before the first trade", () => {
    const earlier = { ...account, values: [{ year: 2026, month: 8, ore: kr(170_000) }] };

    expect(portfolio.valuationOf(earlier, { year: 2026, month: 8 })).toEqual({
      ore: kr(170_000),
      source: "recorded",
    });
  });

  test("months without one are priced", () => {
    expect(portfolio.valuationOf(account, { year: 2026, month: 10 })).toEqual({
      ore: kr(197_000),
      source: "market",
      asOf: "2026-10-09",
    });
    expect(portfolio.includesEstimates([account], { year: 2026, month: 10 })).toBe(false);
  });
});

describe("adjustment", () => {
  test("buys or sells the difference, and nothing when the count is unchanged", () => {
    expect(adjustment(100, 120)).toEqual({ side: "buy", units: 20 });
    expect(adjustment(412.3456, 400)).toEqual({ side: "sell", units: 12.3456 });
    expect(adjustment(0.1 + 0.2, 0.3)).toBeNull();
  });
});
