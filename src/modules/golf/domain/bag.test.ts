import { describe, expect, test } from "vite-plus/test";
import { defaultClubs } from "../content/bag.js";
import { type Club, NARROW_GAP, WIDE_GAP, carryGaps, parseCarry, sortBag } from "./bag.js";

const club = (id: string, carry: number | null): Club => ({
  id,
  name: id,
  model: "",
  carry,
});

describe("carryGaps", () => {
  test("each club to the next shorter one, skipping clubs without a carry", () => {
    const gaps = carryGaps([club("a", 200), club("b", 180), club("putter", null), club("c", 170)]);

    expect(gaps.map((gap) => [gap.from.id, gap.to.id, gap.metres])).toEqual([
      ["a", "b", 20],
      ["b", "c", 10],
    ]);
  });

  test("no gaps with fewer than two measured clubs", () => {
    expect(carryGaps([club("putter", null)])).toEqual([]);
    expect(carryGaps([club("a", 100)])).toEqual([]);
  });

  test("Mats's bag is longest first, with wide gaps at the long end and the 56°, and the 5- and 6-iron close", () => {
    const gaps = carryGaps(defaultClubs("en"));

    expect(gaps.every((gap) => gap.metres > 0)).toBe(true);
    expect(gaps.filter((gap) => gap.metres >= WIDE_GAP).map((gap) => gap.to.id)).toEqual([
      "5w",
      "4h",
      "56",
    ]);
    expect(gaps.filter((gap) => gap.metres <= NARROW_GAP).map((gap) => gap.to.id)).toEqual(["6i"]);
  });
});

describe("sortBag", () => {
  test("longest carry first, clubs without one last", () => {
    const sorted = sortBag([club("putter", null), club("9i", 125), club("driver", 225)]);

    expect(sorted.map((c) => c.id)).toEqual(["driver", "9i", "putter"]);
  });

  test("the default bag is already in order", () => {
    expect(sortBag(defaultClubs("no"))).toEqual(defaultClubs("no"));
  });
});

describe("parseCarry", () => {
  test("whole metres, or empty for none", () => {
    expect(parseCarry(" 145 ")).toBe(145);
    expect(parseCarry("")).toBeNull();
  });

  test("refuses anything else", () => {
    for (const text of ["0", "-5", "12.5", "401", "abc"]) {
      expect(parseCarry(text)).toBeUndefined();
    }
  });
});
