import { describe, expect, test } from "vite-plus/test";
import { paceOf, runPoints } from "./runs";

describe("runs", () => {
  test("the pace is seconds a kilometre, and none without both numbers", () => {
    expect(paceOf({ durationSeconds: 900, distanceMeters: 2500 })).toBe(360);
    expect(paceOf({ durationSeconds: 900, distanceMeters: null })).toBeNull();
    expect(paceOf({ durationSeconds: 900, distanceMeters: 0 })).toBeNull();
  });

  test("one point per workout, oldest first, leaving out what has no pace", () => {
    expect(
      runPoints([
        { date: "2027-01-04", sets: [{ durationSeconds: 900, distanceMeters: 3000 }] },
        {
          date: "2026-12-28",
          sets: [
            { durationSeconds: 600, distanceMeters: 1500 },
            { durationSeconds: 300, distanceMeters: 1000 },
          ],
        },
        { date: "2026-12-30", sets: [{ durationSeconds: 1200, distanceMeters: null }] },
      ]),
    ).toEqual([
      { date: "2026-12-28", durationSeconds: 900, distanceMeters: 2500, pace: 360 },
      { date: "2027-01-04", durationSeconds: 900, distanceMeters: 3000, pace: 300 },
    ]);
  });
});
