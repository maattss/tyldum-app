import { beforeEach, describe, expect, test } from "vite-plus/test";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof testApp>;

beforeEach(async () => {
  app = testApp(await createTestDatabase());
});

const user = "user_owner";

function call(method: string, path: string, body?: unknown, as = user) {
  return app.request(path, {
    method,
    headers: { "content-type": "application/json", "x-test-user": as },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function newAsset(name: string, type: string) {
  const response = await call("POST", "/api/budget/assets", { name, type });

  return ((await response.json()) as { asset: { id: number } }).asset.id;
}

const holdings = async () =>
  (
    (await (await call("GET", "/api/budget/assets")).json()) as {
      assets: { id: number; holdings: unknown[] }[];
    }
  ).assets;

const fund = {
  name: "KLP AksjeGlobal Indeks",
  units: null,
  costBasisOre: 2_000_000,
  valueOre: 2_400_000,
};
const shares = { name: "Tesla", units: 5, costBasisOre: 1_500_000, valueOre: 1_800_000 };

describe("holdings", () => {
  test("an account's holdings are saved whole, listed largest first, and replaced on save", async () => {
    const account = await newAsset("Aksjesparekonto", "stock");

    const saved = await call("PUT", `/api/budget/assets/${account}/holdings`, {
      valuedOn: "2026-10-09",
      holdings: [shares, fund],
    });

    expect(saved.status).toBe(204);
    expect((await holdings())[0]?.holdings).toEqual([
      { ...fund, valuedOn: "2026-10-09" },
      { ...shares, valuedOn: "2026-10-09" },
    ]);

    await call("PUT", `/api/budget/assets/${account}/holdings`, {
      valuedOn: "2026-11-30",
      holdings: [shares],
    });

    expect((await holdings())[0]?.holdings).toEqual([{ ...shares, valuedOn: "2026-11-30" }]);
  });

  test("an asset with nothing saved holds nothing", async () => {
    await newAsset("Brukskonto", "bank_account");

    expect((await holdings())[0]?.holdings).toEqual([]);
  });

  test("only a stock or fund account can hold anything", async () => {
    const house = await newAsset("Huset", "property");

    const response = await call("PUT", `/api/budget/assets/${house}/holdings`, {
      valuedOn: "2026-10-09",
      holdings: [shares],
    });

    expect(response.status).toBe(422);
  });

  test("another user's account cannot be written to", async () => {
    const account = await newAsset("Aksjekonto", "stock");

    const response = await call(
      "PUT",
      `/api/budget/assets/${account}/holdings`,
      { valuedOn: "2026-10-09", holdings: [shares] },
      "user_intruder",
    );

    expect(response.status).toBe(404);
    expect((await holdings())[0]?.holdings).toEqual([]);
  });

  test("deleting the account deletes its holdings", async () => {
    const account = await newAsset("Aksjekonto", "stock");
    await call("PUT", `/api/budget/assets/${account}/holdings`, {
      valuedOn: "2026-10-09",
      holdings: [shares],
    });

    expect((await call("DELETE", `/api/budget/assets/${account}`)).status).toBe(204);
    expect(await holdings()).toEqual([]);
  });
});
