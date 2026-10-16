import { beforeAll, describe, expect, test } from "vite-plus/test";
import type { BudgetItemInput } from "../../../src/modules/budget/contract.js";
import type { BudgetItem } from "../../../src/modules/budget/domain/budget-items.js";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof testApp>;

beforeAll(async () => {
  app = testApp(await createTestDatabase());
});

const newUser = () => `user_${crypto.randomUUID()}`;

function call(user: string | null, method: string, path = "", body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (user !== null) {
    headers["x-test-user"] = user;
  }

  return app.request(`/api/budget/items${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const fees: BudgetItemInput = {
  name: "Kommunale avgifter",
  kind: "cost",
  category: "housing",
  amountOre: 300_000,
  cadence: "quarterly",
  start: { year: 2026, month: 2 },
};

const add = async (user: string, input: BudgetItemInput) =>
  ((await (await call(user, "POST", "", input)).json()) as { item: BudgetItem }).item;

const list = async (user: string) =>
  ((await (await call(user, "GET")).json()) as { items: BudgetItem[] }).items;

describe("budget items", () => {
  test("need a signed-in user", async () => {
    expect((await call(null, "GET")).status).toBe(401);
    expect((await call(null, "POST", "", fees)).status).toBe(401);
  });

  test("are added, changed and deleted", async () => {
    const user = newUser();

    expect(await list(user)).toEqual([]);

    const item = await add(user, fees);

    expect(item).toEqual({ id: item.id, ...fees, end: null, payslip: null, rentalUnitId: null });
    expect(await list(user)).toEqual([item]);

    const changed = await call(user, "PUT", `/${item.id}`, {
      ...fees,
      amountOre: 320_000,
      end: { year: 2027, month: 12 },
    });

    expect(((await changed.json()) as { item: BudgetItem }).item).toMatchObject({
      amountOre: 320_000,
      end: { year: 2027, month: 12 },
    });

    expect((await call(user, "DELETE", `/${item.id}`)).status).toBe(204);
    expect(await list(user)).toEqual([]);
  });

  test("income and savings have no category, whatever is sent", async () => {
    const user = newUser();
    const salary = await add(user, {
      name: "Lønn",
      kind: "income",
      category: "housing",
      amountOre: 5_000_000,
      cadence: "monthly",
      start: { year: 2026, month: 1 },
    });

    expect(salary.category).toBeNull();
  });

  test("monthly pay from a payslip stores an ordinary month's net pay", async () => {
    const user = newUser();
    const payslip = {
      grossOre: 7_000_000,
      benefitsInKindOre: 50_000,
      deductionsOre: 140_000,
      tax: { kind: "table" as const, ore: 2_000_000 },
    };
    const salary = await add(user, {
      name: "Lønn",
      kind: "income",
      amountOre: 1,
      cadence: "monthly",
      start: { year: 2026, month: 1 },
      payslip,
    });

    expect(salary).toMatchObject({ amountOre: 4_860_000, payslip });
    expect((await list(user))[0]).toMatchObject({ amountOre: 4_860_000, payslip });
  });

  test("only monthly income has a payslip, and it must leave something", async () => {
    const user = newUser();
    const payslip = { grossOre: 100_000, tax: { kind: "percent", rateBp: 3_000 } };
    const salary = {
      name: "Lønn",
      kind: "income",
      amountOre: 0,
      cadence: "monthly",
      start: { year: 2026, month: 1 },
    };
    const status = async (input: unknown) => (await call(user, "POST", "", input)).status;

    expect(await status({ ...salary, payslip })).toBe(201);
    expect(await status({ ...salary, kind: "saving", payslip })).toBe(422);
    expect(await status({ ...salary, cadence: "yearly", payslip })).toBe(422);
    expect(await status({ ...salary, payslip: { ...payslip, deductionsOre: 100_000 } })).toBe(422);
    expect(await status(salary)).toBe(422);
  });

  test("another user's items are out of reach", async () => {
    const owner = newUser();
    const other = newUser();
    const item = await add(owner, fees);

    expect(await list(other)).toEqual([]);
    expect((await call(other, "PUT", `/${item.id}`, fees)).status).toBe(404);
    expect((await call(other, "DELETE", `/${item.id}`)).status).toBe(404);
    expect(await list(owner)).toHaveLength(1);
  });

  test("refuse nonsense", async () => {
    const user = newUser();
    const refused = async (input: unknown) => {
      const response = await call(user, "POST", "", input);

      return response.status === 422
        ? Object.keys(((await response.json()) as { fields: Record<string, string[]> }).fields)
        : response.status;
    };

    expect(await refused({ ...fees, category: null })).toEqual(["category"]);
    expect(await refused({ ...fees, amountOre: 0 })).toEqual(["amountOre"]);
    expect(await refused({ ...fees, cadence: "weekly" })).toEqual(["cadence"]);
    expect(await refused({ ...fees, start: { year: 2026, month: 13 } })).toEqual(["start.month"]);
    expect(await refused({ ...fees, end: { year: 2026, month: 1 } })).toEqual(["end"]);
    expect(await refused({ ...fees, name: "  " })).toEqual(["name"]);
    expect((await call(user, "PUT", "/abc", fees)).status).toBe(404);
    expect((await call(user, "DELETE", "/999999")).status).toBe(404);
  });
});
