import { describe, expect, test } from "vite-plus/test";
import { MOTHER, motherForWeek } from "./mother";

describe("mother", () => {
  test("in order, from week 4, in both languages", () => {
    expect(MOTHER[0]!.from).toBe(4);
    for (let index = 1; index < MOTHER.length; index++) {
      expect(MOTHER[index]!.from).toBeGreaterThan(MOTHER[index - 1]!.from);
    }
    for (const entry of MOTHER) {
      expect(entry.text.en.length).toBeGreaterThan(0);
      expect(entry.text.no.length).toBeGreaterThan(0);
    }
  });

  test("each week has the latest entry that has begun", () => {
    expect(motherForWeek(3)).toBeNull();
    expect(motherForWeek(10)).toBe(MOTHER.find((entry) => entry.from === 9)!.text);
    expect(motherForWeek(42)).toBe(MOTHER.at(-1)!.text);
  });
});
