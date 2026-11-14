import { beforeAll, describe, expect, test } from "vite-plus/test";
import { kr } from "../../../src/modules/budget/domain/money.js";
import type { Database } from "../../db/database.js";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";
import type { PriceProvider, RateProvider } from "./integrations/market.js";
import { monthEnds } from "./repositories/market.js";

let db: Database;
let app: ReturnType<typeof testApp>;
const asked: string[] = [];

/** Two instruments, one in dollars, with a close on the first of each month. */
const prices: PriceProvider = {
  search: async (query) => (query === "spare" ? [SBNOR] : []),
  quote: async (symbol) => [SBNOR, TSLA].find((quote) => quote.symbol === symbol) ?? null,
  closes: async (symbol, from) => {
    asked.push(`${symbol} from ${from}`);

    return symbol === "SBNOR.OL"
      ? [
          { date: "2026-09-30", value: 190 },
          { date: "2026-10-09", value: 197 },
        ]
      : [{ date: "2026-10-09", value: 380 }];
  },
};
const rates: RateProvider = async () => [{ date: "2026-10-09", value: 9.5 }];

const SBNOR = {
  symbol: "SBNOR.OL",
  name: "Sparebanken Norge",
  currency: "NOK",
  kind: "stock" as const,
};
const TSLA = { symbol: "TSLA", name: "Tesla, Inc.", currency: "USD", kind: "stock" as const };

beforeAll(async () => {
  db = await createTestDatabase();
  app = testApp(db, { prices, rates, cronSecret: "secret" });
});

const newUser = () => `user_${crypto.randomUUID()}`;

function call(user: string, method: string, path: string, body?: unknown) {
  return app.request(path, {
    method,
    headers: { "content-type": "application/json", "x-test-user": user },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function newAccount(user: string, type = "stock") {
  const response = await call(user, "POST", "/api/budget/assets", { name: "Aksjer (ASK)", type });

  return ((await response.json()) as { asset: { id: number } }).asset.id;
}

const buy = (symbol: string, units: number, kroner: number, date = "2026-09-15") => ({
  symbol,
  date,
  side: "buy",
  units,
  amountOre: kr(kroner),
});

describe("trades and market prices", () => {
  test("a trade stores the instrument, fetches its prices and comes back with the assets", async () => {
    const user = newUser();
    const id = await newAccount(user);

    expect(
      (await call(user, "POST", `/api/budget/assets/${id}/trades`, buy("SBNOR.OL", 1_681, 300_000)))
        .status,
    ).toBe(201);
    expect(
      (
        await call(
          user,
          "POST",
          `/api/budget/assets/${id}/trades`,
          buy("TSLA", 5, 18_000, "2026-10-01"),
        )
      ).status,
    ).toBe(201);
    // A week before the first trade, so that day has a close.
    expect(asked).toContain("SBNOR.OL from 2026-09-08");

    const body = (await (await call(user, "GET", "/api/budget/assets")).json()) as {
      assets: { trades: { units: number }[] }[];
      market: {
        instruments: { symbol: string; currency: string }[];
        prices: { points: { date: string; value: number }[] }[];
        rates: { currency: string; points: unknown[] }[];
      };
    };

    expect(body.assets[0]?.trades.map((trade) => trade.units)).toEqual([1_681, 5]);
    expect(body.market.instruments.map((instrument) => instrument.symbol).sort()).toEqual([
      "SBNOR.OL",
      "TSLA",
    ]);
    expect(body.market.rates).toEqual([
      { currency: "USD", points: [{ date: "2026-10-09", value: 9.5 }] },
    ]);
  });

  test("selling more than is held, or deleting the purchase a sale needs, is refused", async () => {
    const user = newUser();
    const id = await newAccount(user);
    const bought = await call(
      user,
      "POST",
      `/api/budget/assets/${id}/trades`,
      buy("SBNOR.OL", 10, 2_000),
    );
    const purchase = ((await bought.json()) as { trade: { id: number } }).trade.id;

    const oversold = await call(user, "POST", `/api/budget/assets/${id}/trades`, {
      ...buy("SBNOR.OL", 11, 2_200, "2026-10-01"),
      side: "sell",
    });
    expect(oversold.status).toBe(422);
    expect(await oversold.json()).toEqual({ error: "oversold" });

    await call(user, "POST", `/api/budget/assets/${id}/trades`, {
      ...buy("SBNOR.OL", 10, 2_100, "2026-10-01"),
      side: "sell",
    });
    expect((await call(user, "DELETE", `/api/budget/assets/${id}/trades/${purchase}`)).status).toBe(
      422,
    );
  });

  test("an unknown symbol, a non-stock asset and someone else's account are refused", async () => {
    const user = newUser();
    const id = await newAccount(user);
    const house = await newAccount(user, "property");

    const unknown = await call(user, "POST", `/api/budget/assets/${id}/trades`, buy("NOPE", 1, 1));
    expect(await unknown.json()).toEqual({ error: "unknown_symbol" });

    const wrong = await call(
      user,
      "POST",
      `/api/budget/assets/${house}/trades`,
      buy("SBNOR.OL", 1, 1),
    );
    expect(await wrong.json()).toEqual({ error: "wrong_type" });

    const theirs = await call(
      newUser(),
      "POST",
      `/api/budget/assets/${id}/trades`,
      buy("SBNOR.OL", 1, 1),
    );
    expect(theirs.status).toBe(404);
  });

  test("search goes to the provider, and short queries do not", async () => {
    const user = newUser();

    expect(await (await call(user, "GET", "/api/budget/instruments?q=spare")).json()).toEqual({
      instruments: [SBNOR],
    });
    expect(await (await call(user, "GET", "/api/budget/instruments?q=s")).json()).toEqual({
      instruments: [],
    });
  });

  test("the cron needs its secret, and refreshes every held instrument", async () => {
    expect((await app.request("/api/cron/market-prices")).status).toBe(401);

    const response = await app.request("/api/cron/market-prices", {
      headers: { authorization: "Bearer secret" },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ instruments: 2, failed: [] });
  });

  test("the cron answers 500 when every fetch failed, so Vercel shows it", async () => {
    const down: PriceProvider = {
      ...prices,
      closes: async () => {
        throw new Error("Yahoo answered 503");
      },
    };
    const failing = testApp(db, {
      prices: down,
      rates: async () => {
        throw new Error("Norges Bank answered 503");
      },
      cronSecret: "secret",
    });
    const response = await failing.request("/api/cron/market-prices", {
      headers: { authorization: "Bearer secret" },
    });

    expect(response.status).toBe(500);
    const body = (await response.json()) as { closes: number; rates: number; failed: string[] };
    expect(body).toMatchObject({ closes: 0, rates: 0 });
    expect(body.failed.toSorted()).toEqual(["SBNOR.OL", "TSLA", "USD"]);
  });
});

describe("monthEnds", () => {
  test("keeps each month's last point, and the one before the latest for the day's change", () => {
    expect(
      monthEnds([
        { date: "2026-09-29", value: 1 },
        { date: "2026-09-30", value: 2 },
        { date: "2026-10-16", value: 3 },
        { date: "2026-10-19", value: 4 },
        { date: "2026-10-20", value: 5 },
      ]),
    ).toEqual([
      { date: "2026-09-30", value: 2 },
      { date: "2026-10-19", value: 4 },
      { date: "2026-10-20", value: 5 },
    ]);
  });

  test("keeps every point from the day given on", () => {
    expect(
      monthEnds(
        [
          { date: "2026-08-28", value: 1 },
          { date: "2026-08-31", value: 2 },
          { date: "2026-09-29", value: 3 },
          { date: "2026-09-30", value: 4 },
          { date: "2026-10-01", value: 5 },
        ],
        "2026-09-29",
      ).map((point) => point.date),
    ).toEqual(["2026-08-31", "2026-09-29", "2026-09-30", "2026-10-01"]);
  });

  test("adds nothing when the one before is the previous month's last", () => {
    expect(
      monthEnds([
        { date: "2026-09-30", value: 2 },
        { date: "2026-10-01", value: 3 },
      ]),
    ).toEqual([
      { date: "2026-09-30", value: 2 },
      { date: "2026-10-01", value: 3 },
    ]);
  });
});

describe("changing a trade", () => {
  let changeDb: Database;
  let changeApp: ReturnType<typeof testApp>;
  const fetched: string[] = [];

  /** Like the real provider: a close on the day asked from, and the latest. */
  const realistic: PriceProvider = {
    ...prices,
    closes: async (symbol, from) => {
      fetched.push(`${symbol} from ${from}`);

      return [
        { date: from, value: 300 },
        { date: "2026-10-09", value: 380 },
      ];
    },
  };

  beforeAll(async () => {
    changeDb = await createTestDatabase();
    changeApp = testApp(changeDb, { prices: realistic, rates, cronSecret: "secret" });
  });

  function request(user: string, method: string, path: string, body?: unknown) {
    return changeApp.request(path, {
      method,
      headers: { "content-type": "application/json", "x-test-user": user },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function account(user: string) {
    const response = await request(user, "POST", "/api/budget/assets", {
      name: "Aksjer (ASK)",
      type: "stock",
    });

    return ((await response.json()) as { asset: { id: number } }).asset.id;
  }

  async function trade(user: string, id: number, body: unknown) {
    const response = await request(user, "POST", `/api/budget/assets/${id}/trades`, body);

    return ((await response.json()) as { trade: { id: number } }).trade.id;
  }

  const refresh = () =>
    changeApp.request("/api/cron/market-prices", { headers: { authorization: "Bearer secret" } });

  test("saves the new date, side, units and amount", async () => {
    const user = newUser();
    const id = await account(user);
    const tradeId = await trade(user, id, buy("TSLA", 5, 14_868, "2026-10-09"));

    const response = await request(user, "PATCH", `/api/budget/assets/${id}/trades/${tradeId}`, {
      date: "2026-03-31",
      side: "buy",
      units: 4,
      amountOre: kr(14_868.5),
    });

    expect(response.status).toBe(200);

    const body = (await (await request(user, "GET", "/api/budget/assets")).json()) as {
      assets: { trades: { id: number; date: string; units: number; amountOre: number }[] }[];
    };

    expect(body.assets[0]?.trades).toEqual([
      expect.objectContaining({
        id: tradeId,
        date: "2026-03-31",
        units: 4,
        amountOre: kr(14_868.5),
      }),
    ]);
  });

  test("moving the first trade back in time fetches the prices from then", async () => {
    const user = newUser();
    const id = await account(user);
    const tradeId = await trade(user, id, buy("SBNOR.OL", 10, 2_000, "2026-10-01"));

    expect(fetched).toContain("SBNOR.OL from 2026-09-24");

    // An ordinary refresh carries on from the last stored close.
    fetched.length = 0;
    await refresh();
    expect(fetched).toContain("SBNOR.OL from 2026-10-02");

    fetched.length = 0;
    await request(user, "PATCH", `/api/budget/assets/${id}/trades/${tradeId}`, {
      ...buy("SBNOR.OL", 10, 2_000, "2026-04-08"),
      symbol: undefined,
    });
    expect(fetched).toEqual(["SBNOR.OL from 2026-04-01"]);

    // Once the history reaches the trade, refreshes carry on from the latest again.
    fetched.length = 0;
    await refresh();
    expect(fetched).toContain("SBNOR.OL from 2026-10-02");
  });

  test("a change that would sell more than is held, or someone else's trade, is refused", async () => {
    const user = newUser();
    const id = await account(user);
    const purchase = await trade(user, id, buy("SBNOR.OL", 10, 2_000, "2026-09-01"));
    await trade(user, id, { ...buy("SBNOR.OL", 10, 2_100, "2026-10-01"), side: "sell" });

    const late = await request(user, "PATCH", `/api/budget/assets/${id}/trades/${purchase}`, {
      date: "2026-10-05",
      side: "buy",
      units: 10,
      amountOre: kr(2_000),
    });
    expect(late.status).toBe(422);
    expect(await late.json()).toEqual({ error: "oversold" });

    const other = await request(newUser(), "PATCH", `/api/budget/assets/${id}/trades/${purchase}`, {
      date: "2026-09-01",
      side: "buy",
      units: 10,
      amountOre: kr(2_000),
    });
    expect(other.status).toBe(404);
  });
});
