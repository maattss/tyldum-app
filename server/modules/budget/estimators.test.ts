import { beforeEach, describe, expect, test } from "vite-plus/test";
import { createApp } from "../../app.js";
import type { Database } from "../../db/database.js";
import type { IndexRow } from "./integrations/ssb.js";
import type { Vehicle, VehicleLookup } from "./integrations/vegvesen.js";
import { createTestDatabase } from "../../test/database.js";

const tesla: Vehicle = {
  registration: "EK12345",
  make: "TESLA",
  model: "MODEL 3",
  firstRegistered: "2019-11-02",
  fuel: "Elektrisk",
};

const index: IndexRow[] = [
  { region: "001", housingType: "03", year: 2026, quarter: 1, value: 177.2 },
  { region: "001", housingType: "03", year: 2026, quarter: 2, value: 181.0 },
  { region: "003", housingType: "01", year: 2026, quarter: 2, value: 160.0 },
];

let db: Database;
let app: ReturnType<typeof createApp>;
let lookups: string[];

function build(lookupVehicle: VehicleLookup | null) {
  return createApp({
    database: () => db,
    authenticate: async (request) => request.headers.get("x-test-user"),
    authHandler: async () => new Response(null, { status: 404 }),
    lookupVehicle,
    fetchHousePriceIndex: async () => index,
    cronSecret: "cron-secret",
    trainingModel: "unused/in-these-tests",
    aiCredits: async () => ({ balance: 0, used: 0 }),
  });
}

beforeEach(async () => {
  db = await createTestDatabase();
  lookups = [];
  app = build(async (registration) => {
    lookups.push(registration);
    return registration === "EK12345" ? { found: true, vehicle: tesla } : { found: false };
  });
});

const user = "user_owner";

function call(method: string, path: string, body?: unknown, as: string | null = user) {
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (as !== null) {
    headers["x-test-user"] = as;
  }

  return app.request(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function newAsset(name: string, type: string) {
  const response = await call("POST", "/api/budget/assets", { name, type });

  return ((await response.json()) as { asset: { id: number } }).asset.id;
}

type AssetsBody = {
  assets: { id: number; estimator: unknown; vehicle: unknown }[];
  indexes: { region: string; housingType: string; points: unknown[] }[];
};

const assets = async () => (await (await call("GET", "/api/budget/assets")).json()) as AssetsBody;

describe("house price index cron", () => {
  test("refuses a caller without the cron secret", async () => {
    const response = await app.request("/api/cron/house-price-index");

    expect(response.status).toBe(401);
  });

  test("stores SSB's index, and running again replaces rather than duplicates", async () => {
    const authorised = { headers: { authorization: "Bearer cron-secret" } };

    expect((await app.request("/api/cron/house-price-index", authorised)).status).toBe(200);
    expect((await app.request("/api/cron/house-price-index", authorised)).status).toBe(200);

    const house = await newAsset("Leiligheten", "property");
    await call("PUT", `/api/budget/assets/${house}/estimator`, {
      kind: "house_index",
      region: "001",
      housingType: "03",
    });

    const { indexes } = await assets();
    expect(indexes).toEqual([
      {
        region: "001",
        housingType: "03",
        points: [
          { year: 2026, quarter: 1, value: 177.2 },
          { year: 2026, quarter: 2, value: 181.0 },
        ],
      },
    ]);
  });
});

describe("estimators", () => {
  test("a home can follow the regional index, and the setting comes back with the asset", async () => {
    const house = await newAsset("Leiligheten", "property");

    const saved = await call("PUT", `/api/budget/assets/${house}/estimator`, {
      kind: "house_index",
      region: "001",
      housingType: "03",
    });
    expect(saved.status).toBe(204);

    expect((await assets()).assets[0]?.estimator).toEqual({
      kind: "house_index",
      region: "001",
      housingType: "03",
    });
  });

  test("only property can follow the house price index", async () => {
    const car = await newAsset("Bil", "car");

    const response = await call("PUT", `/api/budget/assets/${car}/estimator`, {
      kind: "house_index",
      region: "001",
      housingType: "03",
    });

    expect(response.status).toBe(422);
  });

  test("a car can depreciate, and switching estimates off goes back to carrying forward", async () => {
    const car = await newAsset("Bil", "car");

    await call("PUT", `/api/budget/assets/${car}/estimator`, {
      kind: "depreciation",
      annualRateBp: 1200,
    });
    expect((await assets()).assets[0]?.estimator).toEqual({
      kind: "depreciation",
      annualRateBp: 1200,
    });

    expect((await call("DELETE", `/api/budget/assets/${car}/estimator`)).status).toBe(204);
    expect((await assets()).assets[0]?.estimator).toBeNull();
  });

  test("an absurd depreciation rate is refused", async () => {
    const car = await newAsset("Bil", "car");

    const response = await call("PUT", `/api/budget/assets/${car}/estimator`, {
      kind: "depreciation",
      annualRateBp: 9_000,
    });

    expect(response.status).toBe(422);
  });

  test("another user's asset cannot be given an estimator", async () => {
    const car = await newAsset("Bil", "car");

    const response = await call(
      "PUT",
      `/api/budget/assets/${car}/estimator`,
      { kind: "depreciation", annualRateBp: 1200 },
      "user_intruder",
    );

    expect(response.status).toBe(404);
  });
});

describe("vehicle lookup", () => {
  test("finds the car by registration, however it was typed, and remembers it", async () => {
    const car = await newAsset("Bil", "car");

    const response = await call("POST", `/api/budget/assets/${car}/vehicle`, {
      registration: "ek 12345",
    });

    expect(response.status).toBe(200);
    expect(lookups).toEqual(["EK12345"]);
    expect((await assets()).assets[0]?.vehicle).toEqual(tesla);
  });

  test("says so when the register has no such vehicle", async () => {
    const car = await newAsset("Bil", "car");

    const response = await call("POST", `/api/budget/assets/${car}/vehicle`, {
      registration: "ZZ99999",
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "vehicle_not_found" });
  });

  test("refuses something that cannot be a registration without asking the register", async () => {
    const car = await newAsset("Bil", "car");

    const response = await call("POST", `/api/budget/assets/${car}/vehicle`, {
      registration: "EK1234?",
    });

    expect(response.status).toBe(422);
    expect(lookups).toEqual([]);
  });

  test("only a car can have a vehicle", async () => {
    const house = await newAsset("Leiligheten", "property");

    const response = await call("POST", `/api/budget/assets/${house}/vehicle`, {
      registration: "EK12345",
    });

    expect(response.status).toBe(422);
    expect(lookups).toEqual([]);
  });

  test("never asks the register about someone else's asset", async () => {
    const car = await newAsset("Bil", "car");

    const response = await call(
      "POST",
      `/api/budget/assets/${car}/vehicle`,
      { registration: "EK12345" },
      "user_someone_else",
    );

    expect(response.status).toBe(404);
    expect(lookups).toEqual([]);
  });

  test("answers 502 when the register fails, not a bare 500", async () => {
    app = build(async () => {
      throw new Error("Statens vegvesen answered 500");
    });
    const car = await newAsset("Bil", "car");

    const response = await call("POST", `/api/budget/assets/${car}/vehicle`, {
      registration: "EK12345",
    });

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "lookup_failed" });
  });

  test("answers 503 when no API key is configured", async () => {
    app = build(null);
    const car = await newAsset("Bil", "car");

    const response = await call("POST", `/api/budget/assets/${car}/vehicle`, {
      registration: "EK12345",
    });

    expect(response.status).toBe(503);
  });
});
