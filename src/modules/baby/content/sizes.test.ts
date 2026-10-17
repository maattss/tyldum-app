import { describe, expect, test } from "vite-plus/test";
import { SIZES, sizeForWeek } from "./sizes";

describe("sizes", () => {
  test("every week from 4 to 40 has one, in both languages", () => {
    for (let week = 4; week <= 40; week++) {
      const size = SIZES[week];

      expect(size, `week ${week}`).toBeDefined();
      expect(size!.like.en.length, `week ${week}`).toBeGreaterThan(0);
      expect(size!.like.no.length, `week ${week}`).toBeGreaterThan(0);
    }
  });

  test("the baby only grows", () => {
    for (let week = 5; week <= 40; week++) {
      expect(SIZES[week]!.lengthCm, `week ${week}`).toBeGreaterThan(SIZES[week - 1]!.lengthCm);
      expect(SIZES[week]!.weightG ?? 0, `week ${week}`).toBeGreaterThanOrEqual(
        SIZES[week - 1]!.weightG ?? 0,
      );
    }
  });

  test("week 7 is a blueberry; past 40 stays at 40; before 4 is nothing", () => {
    expect(sizeForWeek(7)?.like.no).toBe("et blåbær");
    expect(sizeForWeek(42)).toBe(SIZES[40]);
    expect(sizeForWeek(3)).toBeNull();
  });
});
