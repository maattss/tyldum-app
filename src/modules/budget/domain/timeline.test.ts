import { describe, expect, test } from "vite-plus/test";
import { chartDays, daysBetween } from "./timeline.js";

describe("daysBetween", () => {
  test("counts every day across a month's end, both ends included", () => {
    expect(daysBetween("2026-10-30", "2026-11-02")).toEqual([
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
      "2026-11-02",
    ]);
  });
});

describe("chartDays", () => {
  test("starts at the period's start, or later at the first value", () => {
    expect(chartDays("1m", "2026-10-21", "2026-01-01")[0]).toBe("2026-09-21");
    expect(chartDays("1y", "2026-10-21", "2026-10-15")).toEqual(
      daysBetween("2026-10-15", "2026-10-21"),
    );
  });

  test("takes a day a week over a long span, ending today", () => {
    const days = chartDays("all", "2026-10-21", "2023-01-01");

    expect(days.at(-1)).toBe("2026-10-21");
    expect(days.at(-2)).toBe("2026-10-14");
    expect(days.length).toBeLessThan(200);
  });

  test("is empty with nothing recorded", () => {
    expect(chartDays("all", "2026-10-21", null)).toEqual([]);
  });
});
