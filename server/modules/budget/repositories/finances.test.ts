import { beforeAll, describe, expect, test } from "vite-plus/test";
import { kr } from "../../../../src/modules/budget/domain/money.js";
import type { Database } from "../../../db/database.js";
import { createTestDatabase, ensureTestUser } from "../../../test/database.js";
import { listFinances, saveFinance } from "./finances.js";

let db: Database;

beforeAll(async () => {
  db = await createTestDatabase();
});

const newUser = async () => {
  const id = `user_${crypto.randomUUID()}`;

  await ensureTestUser(db, id);

  return id;
};

describe("finances", () => {
  test("saving a month twice replaces it rather than adding a second row", async () => {
    const user = await newUser();
    const aug = { year: 2026, month: 8 };

    await saveFinance(db, user, aug, { incomeOre: kr(50_000), spendingOre: kr(30_000) });
    await saveFinance(db, user, aug, { incomeOre: kr(52_000), spendingOre: kr(31_000) });

    expect(await listFinances(db, user)).toEqual([
      { ...aug, incomeOre: kr(52_000), spendingOre: kr(31_000) },
    ]);
  });

  test("lists newest first, across a year boundary", async () => {
    const user = await newUser();
    const amounts = { incomeOre: kr(1), spendingOre: kr(1) };

    await saveFinance(db, user, { year: 2025, month: 12 }, amounts);
    await saveFinance(db, user, { year: 2026, month: 1 }, amounts);
    await saveFinance(db, user, { year: 2025, month: 11 }, amounts);

    const months = (await listFinances(db, user)).map(({ year, month }) => `${year}-${month}`);
    expect(months).toEqual(["2026-1", "2025-12", "2025-11"]);
  });

  test("only ever returns the user's own months", async () => {
    await saveFinance(
      db,
      await newUser(),
      { year: 2026, month: 8 },
      { incomeOre: 1, spendingOre: 1 },
    );

    expect(await listFinances(db, await newUser())).toEqual([]);
  });
});
