import { describe, expect, test } from "vite-plus/test";
import { assetInput, cashFlowInput } from "../src/modules/budget/contract.js";
import { demoData } from "./demo-data.ts";

describe("demoData", () => {
  const data = demoData({ year: 2026, month: 10 });

  test("covers 18 months ending at the given one", () => {
    expect(data.months).toHaveLength(18);
    expect(data.months.at(-1)).toEqual({ year: 2026, month: 10 });
  });

  test("passes the same validation the API applies", () => {
    for (const month of data.cashFlow) {
      if (month !== null) {
        expect(cashFlowInput.safeParse(month).success).toBe(true);
      }
    }

    for (const { values, ...asset } of data.assets) {
      expect(assetInput.safeParse(asset).success).toBe(true);
      expect(values.every((ore) => ore === null || (Number.isInteger(ore) && ore >= 0))).toBe(true);
    }
  });

  test("leaves gaps, so the charts show what real use looks like", () => {
    expect(data.cashFlow.filter((month) => month === null).length).toBeGreaterThan(0);
    expect(data.assets.some((asset) => asset.values.includes(null))).toBe(true);
  });

  test("values every asset in the latest month", () => {
    expect(data.assets.every((asset) => asset.values.at(-1) !== null)).toBe(true);
  });
});
