import { describe, expect, it } from "vite-plus/test";
import {
  addDays,
  currentWeekNumber,
  daysBetween,
  startOfIsoWeek,
  toIsoDate,
  weekEndDate,
  weekStartDate,
  workoutDate,
} from "./dates.js";

// Monday 2026-08-03
const MONDAY = "2026-08-03";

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

describe("weekStartDate / weekEndDate", () => {
  it("week 1 starts on the program start date", () => {
    expect(weekStartDate(MONDAY, 1)).toBe("2026-08-03");
    expect(weekEndDate(MONDAY, 1)).toBe("2026-08-09");
  });

  it("each later week is seven days on", () => {
    expect(weekStartDate(MONDAY, 3)).toBe("2026-08-17");
    expect(weekEndDate(MONDAY, 3)).toBe("2026-08-23");
  });
});

describe("workoutDate", () => {
  it("maps ISO day-of-week onto the right calendar day", () => {
    expect(workoutDate(MONDAY, 1, 1)).toBe("2026-08-03"); // Monday
    expect(workoutDate(MONDAY, 1, 7)).toBe("2026-08-09"); // Sunday
    expect(workoutDate(MONDAY, 2, 3)).toBe("2026-08-12"); // Wed of week 2
  });
});

describe("currentWeekNumber", () => {
  it("is week 1 on the start date", () => {
    expect(currentWeekNumber(MONDAY, 4, MONDAY)).toBe(1);
  });

  it("advances with the calendar", () => {
    expect(currentWeekNumber(MONDAY, 4, "2026-08-09")).toBe(1);
    expect(currentWeekNumber(MONDAY, 4, "2026-08-10")).toBe(2);
    expect(currentWeekNumber(MONDAY, 4, "2026-08-24")).toBe(4);
  });

  it("clamps rather than running past the end of the program", () => {
    expect(currentWeekNumber(MONDAY, 4, "2027-01-01")).toBe(4);
  });

  it("clamps to week 1 before the program starts", () => {
    expect(currentWeekNumber(MONDAY, 4, "2026-07-01")).toBe(1);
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
