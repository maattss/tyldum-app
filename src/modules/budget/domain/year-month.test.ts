import { describe, expect, test } from "vite-plus/test";
import {
  addMonths,
  currentYearMonth,
  isRealMonth,
  monthKey,
  monthLabel,
  monthWindow,
} from "./year-month.js";

describe("monthKey", () => {
  test("orders across a year boundary", () => {
    // December 2025 has the larger month number but is the earlier date.
    expect(monthKey({ year: 2025, month: 12 })).toBeLessThan(monthKey({ year: 2026, month: 1 }));
  });
});

describe("isRealMonth", () => {
  test("accepts any month a person could mean", () => {
    expect(isRealMonth({ year: 2026, month: 1 })).toBe(true);
    expect(isRealMonth({ year: 1900, month: 12 })).toBe(true);
  });

  test("rejects what only a crafted URL would contain", () => {
    // ?month=99 used to overflow: one "previous month" from it landed in 2034.
    expect(isRealMonth({ year: 2026, month: 99 })).toBe(false);
    expect(isRealMonth({ year: 2026, month: 0 })).toBe(false);
    expect(isRealMonth({ year: 99999, month: 1 })).toBe(false);
    expect(isRealMonth({ year: 2026, month: 1.5 })).toBe(false);
    expect(isRealMonth({ year: Number.NaN, month: 1 })).toBe(false);
  });
});

describe("addMonths", () => {
  test("crosses year boundaries in both directions", () => {
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(addMonths({ year: 2025, month: 12 }, 1)).toEqual({ year: 2026, month: 1 });
    expect(addMonths({ year: 2026, month: 8 }, -18)).toEqual({ year: 2025, month: 2 });
  });
});

describe("currentYearMonth", () => {
  test("judges the month in Oslo, not UTC", () => {
    // 23:30 UTC on 31 July is already 01:30 on 1 August in Oslo (CEST, UTC+2).
    expect(currentYearMonth(new Date("2026-07-31T23:30:00Z"))).toEqual({ year: 2026, month: 8 });
  });
});

describe("monthWindow", () => {
  test("ends at the given month, oldest first", () => {
    const window = monthWindow({ year: 2026, month: 2 }, 3);

    expect(window).toEqual([
      { year: 2025, month: 12 },
      { year: 2026, month: 1 },
      { year: 2026, month: 2 },
    ]);
  });
});

describe("monthLabel", () => {
  test("names the month in full, whatever the machine's time zone", () => {
    expect(monthLabel({ year: 2026, month: 1 }, "en")).toBe("January 2026");
    expect(monthLabel({ year: 2025, month: 12 }, "en")).toBe("December 2025");
  });

  test("starts a Norwegian heading with a capital", () => {
    expect(monthLabel({ year: 2026, month: 10 }, "no")).toBe("Oktober 2026");
  });
});
