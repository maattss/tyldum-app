import { describe, expect, test } from "vite-plus/test";
import { chronological, historyRows, isGoodChange, recordedSince } from "./history.js";
import { kr } from "./money.js";

const value = (year: number, month: number, kroner: number) => ({ year, month, ore: kr(kroner) });

describe("chronological", () => {
  test("orders across a year boundary", () => {
    expect(chronological([value(2026, 1, 2), value(2025, 12, 1)])).toEqual([
      value(2025, 12, 1),
      value(2026, 1, 2),
    ]);
  });
});

describe("recordedSince", () => {
  test("keeps only what was recorded from the window's first month on", () => {
    const values = [value(2025, 9, 1), value(2025, 11, 2), value(2026, 8, 3)];

    expect(recordedSince(values, { year: 2025, month: 11 })).toEqual([
      value(2025, 11, 2),
      value(2026, 8, 3),
    ]);
  });
});

describe("historyRows", () => {
  test("lists newest first, each with its change since the previous recorded value", () => {
    const rows = historyRows([value(2026, 3, 100), value(2026, 1, 80), value(2026, 4, 100)]);

    expect(rows.map(({ month, change }) => [month, change])).toEqual([
      [4, 0],
      [3, kr(20)],
      [1, null],
    ]);
  });

  test("compares with the previous recorded month, not the calendar month before", () => {
    // January to March with nothing in February is one change of 20, not two.
    const [march] = historyRows([value(2026, 1, 80), value(2026, 3, 100)]);

    expect(march?.change).toBe(kr(20));
  });
});

describe("isGoodChange", () => {
  test("up is good for what you own and bad for what you owe", () => {
    expect(isGoodChange(kr(100), false)).toBe(true);
    expect(isGoodChange(kr(100), true)).toBe(false);
    expect(isGoodChange(kr(-100), true)).toBe(true);
  });

  test("no change is neither", () => {
    expect(isGoodChange(0, false)).toBeNull();
    expect(isGoodChange(null, true)).toBeNull();
  });
});
