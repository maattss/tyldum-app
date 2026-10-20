import { describe, expect, test } from "vite-plus/test";
import { estimateMax, liftPoints, liftTrend, type LiftWorkout } from "./progress";

const workout = (date: string, ...sets: [number, number][]): LiftWorkout => ({
  date,
  sets: sets.map(([weightKg, reps]) => ({ weightKg, reps })),
});

describe("lift progress", () => {
  test("estimates a one-rep max by Epley", () => {
    expect(estimateMax(100, 5)).toBe(116.7);
    expect(estimateMax(80, 1)).toBe(82.7);
  });

  test("takes each workout's best set, oldest first, and skips what says nothing", () => {
    const points = liftPoints([
      workout("2026-10-12", [80, 6], [85, 3], [60, 15]),
      workout("2026-10-05", [80, 5]),
      { date: "2026-10-08", sets: [{ weightKg: null, reps: 10 }] },
    ]);

    expect(points.map((point) => [point.date, point.top])).toEqual([
      ["2026-10-05", { weightKg: 80, reps: 5 }],
      // 80 × 6 (96) beats 85 × 3 (93.5); 60 × 15 is past 12 reps.
      ["2026-10-12", { weightKg: 80, reps: 6 }],
    ]);
  });

  test("rising, stalled, falling, or too early to say", () => {
    const at = (estimates: number[]) =>
      liftTrend(
        estimates.map((estimate, index) => ({
          date: `2026-10-${String(index + 1).padStart(2, "0")}`,
          estimate,
          top: { weightKg: estimate, reps: 1 },
        })),
      );

    expect(at([100, 101])).toEqual({ kind: "new" });
    expect(at([100, 101, 102, 103])).toEqual({ kind: "rising" });
    // The best (105) was the second workout; three since without one, none far under.
    expect(at([100, 105, 104, 105, 103])).toEqual({ kind: "stalled", since: "2026-10-03" });
    expect(at([100, 110, 100, 101, 99])).toEqual({ kind: "falling", since: "2026-10-03" });
  });
});
