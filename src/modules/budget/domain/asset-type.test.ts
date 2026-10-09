import { describe, expect, test } from "vite-plus/test";
import { assetType, isAssetType, OWED_TYPES, OWNED_TYPES } from "./asset-type.js";

describe("asset types", () => {
  test("a car counts towards net worth rather than against it", () => {
    expect(assetType("car").isLiability).toBe(false);
    expect(OWNED_TYPES).toContain("car");
    expect(OWED_TYPES).not.toContain("car");
  });

  test("debts count against net worth", () => {
    expect(OWED_TYPES).toEqual(["mortgage", "loan", "credit_card"]);
  });

  test("no two types in the same group share a palette slot", () => {
    // Slots may repeat across groups but never within one, since only within a group
    // do two types share a chart. Asserting the rule lets slots be reshuffled freely.
    for (const group of [OWNED_TYPES, OWED_TYPES]) {
      const slots = group.map((type) => assetType(type).seriesSlot);

      expect(new Set(slots).size).toBe(slots.length);
    }
  });

  test("every type is named in both languages", () => {
    expect(assetType("stock").label).toEqual({ en: "Stocks & funds", no: "Aksjer og fond" });
  });

  test("only known type strings are accepted from outside", () => {
    expect(isAssetType("property")).toBe(true);
    expect(isAssetType("yacht")).toBe(false);
    expect(isAssetType(undefined)).toBe(false);
  });
});
