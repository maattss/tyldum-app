import { beforeEach, describe, expect, test } from "vite-plus/test";
import { kr } from "../../src/modules/budget/domain/money.js";
import { createAuth } from "../auth.js";
import type { Database } from "../db/database.js";
import {
  createAsset,
  listPortfolio,
  saveMonthValues,
} from "../modules/budget/repositories/assets.js";
import { listFinances, saveFinance } from "../modules/budget/repositories/finances.js";
import { createTestDatabase } from "../test/database.js";
import { claimData, orphanedUserIds } from "./claim.js";

let db: Database;
let accountId: string;

beforeEach(async () => {
  db = await createTestDatabase();

  const { user } = await createAuth({
    database: db,
    secret: "test-secret-that-is-at-least-32-characters-long",
    baseURL: "http://localhost:5299",
    trustedOrigins: ["http://localhost:5299"],
    allowSignUp: true,
  }).api.signUpEmail({
    body: { name: "Owner", email: "owner@saldo.test", password: "a-long-test-password" },
  });

  accountId = user.id;
});

const clerkId = "user_2clerkEraId";
const aug = { year: 2026, month: 8 };

describe("orphanedUserIds", () => {
  test("finds data whose owner has no account, once each", async () => {
    await createAsset(db, clerkId, { name: "Huset", type: "property" });
    await createAsset(db, clerkId, { name: "Bil", type: "car" });
    await saveFinance(db, clerkId, aug, { incomeOre: kr(1), spendingOre: kr(1) });

    expect(await orphanedUserIds(db)).toEqual([clerkId]);
  });

  test("ignores data that already belongs to an account", async () => {
    await createAsset(db, accountId, { name: "Mine", type: "cash" });

    expect(await orphanedUserIds(db)).toEqual([]);
  });
});

describe("claimData", () => {
  test("moves assets, their values and cash flow to the account", async () => {
    const house = await createAsset(db, clerkId, { name: "Huset", type: "property" });
    await saveMonthValues(db, clerkId, aug, [{ assetId: house.id, ore: kr(4_000_000) }]);
    await saveFinance(db, clerkId, aug, { incomeOre: kr(50_000), spendingOre: kr(30_000) });

    await claimData(db, await orphanedUserIds(db), accountId);

    const [asset] = await listPortfolio(db, accountId);
    expect(asset?.name).toBe("Huset");
    // Values hang off the asset, so they come along without being moved themselves.
    expect(asset?.values).toEqual([{ ...aug, ore: kr(4_000_000) }]);
    expect(await listFinances(db, accountId)).toHaveLength(1);
    expect(await orphanedUserIds(db)).toEqual([]);
  });

  test("leaves another account's data alone", async () => {
    const other = "some-other-account";
    await createAsset(db, other, { name: "Theirs", type: "cash" });
    await createAsset(db, clerkId, { name: "Mine", type: "cash" });

    await claimData(db, [clerkId], accountId);

    expect((await listPortfolio(db, other)).map((asset) => asset.name)).toEqual(["Theirs"]);
  });
});
