import { beforeAll, describe, expect, test } from "vite-plus/test";
import type { Database } from "../../../db/database.js";
import { createTestDatabase, ensureTestUser } from "../../../test/database.js";
import { getMemory, replaceMemory, saveMemory } from "./memory.js";

let db: Database;

beforeAll(async () => {
  db = await createTestDatabase();
  await ensureTestUser(db, "user-a");
  await ensureTestUser(db, "user-b");
});

describe("replaceMemory", () => {
  test("saves over the memory it read, and refuses once another has saved", async () => {
    // Two rewrites read the same memory; the first to save wins, the second must retry.
    await saveMemory(db, "user-a", "Lifts:\n- Knebøy 85 kg × 5");

    expect(await replaceMemory(db, "user-a", "first", "Lifts:\n- Knebøy 85 kg × 5")).toBe(true);
    expect(await replaceMemory(db, "user-a", "second", "Lifts:\n- Knebøy 85 kg × 5")).toBe(false);
    expect((await getMemory(db, "user-a"))?.content).toBe("first");
  });

  test("creates the first memory once, even when two try at the same time", async () => {
    expect(await replaceMemory(db, "user-b", "first", null)).toBe(true);
    expect(await replaceMemory(db, "user-b", "second", null)).toBe(false);
    expect((await getMemory(db, "user-b"))?.content).toBe("first");
  });
});
