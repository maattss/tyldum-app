import { describe, expect, test } from "vite-plus/test";
import { trainingWeek } from "./week";

describe("the training week", () => {
  // Friday 6 November 2026; its week starts Monday 2 November.
  const on = "2026-11-06";

  test("lists this week's days once each, Monday first", () => {
    expect(trainingWeek(["2026-11-04", "2026-11-02", "2026-11-04", "2026-11-01"], on).days).toEqual(
      ["2026-11-02", "2026-11-04"],
    );
  });

  test("counts the weeks in a row that reached the aim", () => {
    const done = ["2026-10-19", "2026-10-21", "2026-10-26", "2026-10-29", "2026-10-30"];

    // This week has none yet, which does not break the streak.
    expect(trainingWeek(done, on).streakWeeks).toBe(2);
    // Once this week reaches the aim, it counts too.
    expect(trainingWeek([...done, "2026-11-02", "2026-11-05"], on).streakWeeks).toBe(3);
    // A week with one session ends it.
    expect(
      trainingWeek(["2026-10-12", "2026-10-14", "2026-10-21", ...done.slice(2)], on).streakWeeks,
    ).toBe(1);
  });
});
