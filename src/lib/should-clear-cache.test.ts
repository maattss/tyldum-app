import { describe, expect, test } from "vite-plus/test";
import { shouldClearCache } from "./session-hint";

describe("shouldClearCache", () => {
  test("keeps the start-up's answers when the first check names a user", () => {
    expect(shouldClearCache(undefined, "mats")).toBe(false);
  });

  test("drops what was kept when the first check says signed out", () => {
    expect(shouldClearCache(undefined, null)).toBe(true);
  });

  test("drops it on signing out or another user, keeps it for the same one", () => {
    expect(shouldClearCache("mats", null)).toBe(true);
    expect(shouldClearCache("mats", "other")).toBe(true);
    expect(shouldClearCache("mats", "mats")).toBe(false);
    expect(shouldClearCache(null, null)).toBe(false);
  });
});
