import { describe, expect, it } from "vite-plus/test";
import { addDays, daysBetween, startOfIsoWeek, toIsoDate } from "./dates.js";

describe("toIsoDate", () => {
  it("uses local calendar components, not UTC", () => {
    // Local midnight east of UTC would shift a day under toISOString()
    expect(toIsoDate(new Date(2026, 7, 3))).toBe("2026-08-03");
    expect(toIsoDate(new Date(2026, 0, 1))).toBe("2026-01-01");
  });

  it("survives a late-evening local time", () => {
    expect(toIsoDate(new Date(2026, 7, 3, 23, 59))).toBe("2026-08-03");
  });
});

describe("addDays / daysBetween", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-08-31", 1)).toBe("2026-09-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("crosses a DST change without drifting", () => {
    // Europe/Oslo springs forward on 2026-03-29
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });

  it("handles a leap day", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
  });
});

describe("startOfIsoWeek", () => {
  it("returns the Monday of the given week", () => {
    expect(startOfIsoWeek("2026-08-05")).toBe("2026-08-03"); // Wednesday
    expect(startOfIsoWeek("2026-08-03")).toBe("2026-08-03"); // Monday
  });

  it("treats Sunday as the end of the week, not the start", () => {
    expect(startOfIsoWeek("2026-08-09")).toBe("2026-08-03");
  });
});
