import { beforeAll, describe, expect, test } from "vite-plus/test";
import { kr } from "../../../../src/modules/budget/domain/money.js";
import type { Database } from "../../../db/database.js";
import { createTestDatabase, ensureTestUser } from "../../../test/database.js";
import { createAsset, deleteAsset, listPortfolio, saveMonthValues, updateAsset } from "./assets.js";

let db: Database;

beforeAll(async () => {
  db = await createTestDatabase();
});

/** A fresh user per test. Every query is scoped by user, so this isolates tests too. */
const newUser = async () => {
  const id = `user_${crypto.randomUUID()}`;

  await ensureTestUser(db, id);

  return id;
};

const aug = { year: 2026, month: 8 };

describe("listPortfolio", () => {
  test("returns the user's assets by name, case-insensitively, with their values", async () => {
    const user = await newUser();
    const house = await createAsset(db, user, { name: "huset", type: "property" });
    await createAsset(db, user, { name: "Bil", type: "car" });
    await saveMonthValues(db, user, aug, [{ assetId: house.id, ore: kr(4_000_000) }]);

    const portfolio = await listPortfolio(db, user);

    expect(portfolio.map((asset) => asset.name)).toEqual(["Bil", "huset"]);
    expect(portfolio[1]?.values).toEqual([{ ...aug, ore: kr(4_000_000) }]);
  });

  test("never includes another user's assets", async () => {
    const mine = await newUser();
    await createAsset(db, await newUser(), { name: "Someone else's", type: "cash" });

    expect(await listPortfolio(db, mine)).toEqual([]);
  });
});

describe("updateAsset and deleteAsset", () => {
  test("rename and re-type the user's own asset", async () => {
    const user = await newUser();
    const asset = await createAsset(db, user, { name: "Konto", type: "bank_account" });

    expect(await updateAsset(db, user, asset.id, { name: "Kontanter", type: "cash" })).toBe(true);

    const [updated] = await listPortfolio(db, user);
    expect(updated).toMatchObject({ name: "Kontanter", type: "cash" });
  });

  test("an asset is owned in full until a share is set, and keeps its share on a rename", async () => {
    const user = await newUser();
    const flat = await createAsset(db, user, { name: "Leilighet", type: "property" });

    expect(flat.ownershipShareBp).toBe(10_000);

    await updateAsset(db, user, flat.id, {
      name: "Leilighet",
      type: "property",
      ownershipShareBp: 5500,
    });
    await updateAsset(db, user, flat.id, { name: "Fabrikkgaten", type: "property" });

    const [updated] = await listPortfolio(db, user);
    expect(updated).toMatchObject({ name: "Fabrikkgaten", ownershipShareBp: 5500 });
  });

  test("cannot touch another user's asset, and say so the same way as a missing one", async () => {
    const owner = await newUser();
    const intruder = await newUser();
    const asset = await createAsset(db, owner, { name: "Huset", type: "property" });

    expect(await updateAsset(db, intruder, asset.id, { name: "Mine now", type: "cash" })).toBe(
      false,
    );
    expect(await deleteAsset(db, intruder, asset.id)).toBe(false);
    expect(await updateAsset(db, intruder, 999_999, { name: "x", type: "cash" })).toBe(false);

    const [untouched] = await listPortfolio(db, owner);
    expect(untouched?.name).toBe("Huset");
  });

  test("deleting an asset deletes its history", async () => {
    const user = await newUser();
    const asset = await createAsset(db, user, { name: "Fond", type: "stock" });
    await saveMonthValues(db, user, aug, [{ assetId: asset.id, ore: kr(1_000) }]);

    expect(await deleteAsset(db, user, asset.id)).toBe(true);
    expect(await listPortfolio(db, user)).toEqual([]);
  });
});

describe("saveMonthValues", () => {
  test("replaces an earlier value for the same month rather than adding a second", async () => {
    const user = await newUser();
    const asset = await createAsset(db, user, { name: "Konto", type: "bank_account" });

    await saveMonthValues(db, user, aug, [{ assetId: asset.id, ore: kr(100) }]);
    await saveMonthValues(db, user, aug, [{ assetId: asset.id, ore: kr(250) }]);

    const [saved] = await listPortfolio(db, user);
    expect(saved?.values).toEqual([{ ...aug, ore: kr(250) }]);
  });

  test("a null deletes that month's value and leaves other months alone", async () => {
    const user = await newUser();
    const asset = await createAsset(db, user, { name: "Konto", type: "bank_account" });
    const july = { year: 2026, month: 7 };

    await saveMonthValues(db, user, july, [{ assetId: asset.id, ore: kr(100) }]);
    await saveMonthValues(db, user, aug, [{ assetId: asset.id, ore: kr(200) }]);
    await saveMonthValues(db, user, aug, [{ assetId: asset.id, ore: null }]);

    const [saved] = await listPortfolio(db, user);
    expect(saved?.values).toEqual([{ ...july, ore: kr(100) }]);
  });

  test("a zero is stored as a recorded zero, not treated as blank", async () => {
    const user = await newUser();
    const asset = await createAsset(db, user, { name: "Kredittkort", type: "credit_card" });

    await saveMonthValues(db, user, aug, [{ assetId: asset.id, ore: 0 }]);

    const [saved] = await listPortfolio(db, user);
    expect(saved?.values).toEqual([{ ...aug, ore: 0 }]);
  });

  test("writes nothing if any asset belongs to someone else", async () => {
    const user = await newUser();
    const mine = await createAsset(db, user, { name: "Mine", type: "cash" });
    const theirs = await createAsset(db, await newUser(), { name: "Theirs", type: "cash" });

    const result = await saveMonthValues(db, user, aug, [
      { assetId: mine.id, ore: kr(10) },
      { assetId: theirs.id, ore: kr(10) },
    ]);

    expect(result).toBe("unknown_asset");
    // All or nothing: the valid half was not written either.
    const [untouched] = await listPortfolio(db, user);
    expect(untouched?.values).toEqual([]);
  });

  test("the database itself refuses a negative value", async () => {
    // Validation stops this first; the check constraint is the backstop if it ever doesn't.
    const user = await newUser();
    const asset = await createAsset(db, user, { name: "Konto", type: "bank_account" });

    await expect(
      saveMonthValues(db, user, aug, [{ assetId: asset.id, ore: -1 }]),
    ).rejects.toThrow();
  });
});
