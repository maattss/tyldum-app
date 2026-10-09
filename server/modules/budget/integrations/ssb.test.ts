import { describe, expect, test } from "vite-plus/test";
import { fetchHousePriceIndex, parseHousePriceIndex } from "./ssb.js";

/** A real SSB response for two regions, two housing types and two quarters (trimmed). */
const response = {
  id: ["Region", "Boligtype", "ContentsCode", "Tid"],
  size: [2, 2, 1, 2],
  dimension: {
    Region: { category: { index: { "001": 0, "003": 1 } } },
    Boligtype: { category: { index: { "00": 0, "03": 1 } } },
    ContentsCode: { category: { index: { Boligindeks: 0 } } },
    Tid: { category: { index: { "2026K1": 0, "2026K2": 1 } } },
  },
  value: [174.2, 174.1, 177.2, 177.2, 158.5, 164.4, 162.6, 166.1],
};

describe("parseHousePriceIndex", () => {
  test("puts every number on its region, housing type and quarter", () => {
    const rows = parseHousePriceIndex(response);

    expect(rows).toHaveLength(8);
    // Oslo apartments, 2026 Q2: Region 0, Boligtype 1, Tid 1 → flat index 3.
    expect(rows).toContainEqual({
      region: "001",
      housingType: "03",
      year: 2026,
      quarter: 2,
      value: 177.2,
    });
    // Bergen, all types, 2026 Q2: flat index 5.
    expect(rows).toContainEqual({
      region: "003",
      housingType: "00",
      year: 2026,
      quarter: 2,
      value: 164.4,
    });
  });

  test("skips missing cells instead of reading them as zero", () => {
    const rows = parseHousePriceIndex({ ...response, value: [null, 1, 1, 1, 1, 1, 1, 1] });

    expect(rows).toHaveLength(7);
    expect(rows.some((row) => row.value === 0)).toBe(false);
  });

  test("refuses a response in an unexpected shape", () => {
    expect(() => parseHousePriceIndex({ unexpected: true })).toThrow();
  });
});

describe("fetchHousePriceIndex", () => {
  test("reports an error from SSB instead of returning nothing", async () => {
    const failing = async () => new Response("down", { status: 503 });

    await expect(fetchHousePriceIndex(failing as typeof fetch)).rejects.toThrow("503");
  });
});
