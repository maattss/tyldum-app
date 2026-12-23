import { describe, expect, test } from "vite-plus/test";
import { currentExercise, restsAfter } from "./current";

const entry = (key: string, logged: number, planned: number | null, superset?: string) => ({
  key,
  sets: Array.from({ length: logged }),
  target: planned === null ? null : { targetSets: planned, superset: superset ?? null },
});

describe("the current exercise", () => {
  test("is the first with a planned set left", () => {
    expect(currentExercise([entry("a", 3, 3), entry("b", 1, 3), entry("c", 0, 3)], null)).toBe("b");
  });

  test("is none once every planned set is logged", () => {
    expect(currentExercise([entry("a", 3, 3), entry("b", 4, 3)], null)).toBeUndefined();
  });

  test("counts one set for an exercise without a plan", () => {
    expect(currentExercise([entry("a", 0, null)], null)).toBe("a");
    expect(currentExercise([entry("a", 1, null)], null)).toBeUndefined();
  });

  test("is the chosen one while it has sets left, then the first again", () => {
    const entries = [entry("a", 0, 3), entry("b", 0, 3)];

    expect(currentExercise(entries, "b")).toBe("b");
    expect(currentExercise([entry("a", 0, 3), entry("b", 3, 3)], "b")).toBe("a");
    expect(currentExercise(entries, "gone")).toBe("a");
  });

  test("alternates a superset's members, and choosing one chooses the pair", () => {
    const pair = (a: number, b: number) => [
      entry("x", 0, 3),
      entry("a1", a, 3, "S"),
      entry("a2", b, 3, "S"),
    ];

    expect(currentExercise(pair(0, 0), "a2")).toBe("a1");
    expect(currentExercise(pair(1, 0), "a1")).toBe("a2");
    expect(currentExercise(pair(1, 1), "a2")).toBe("a1");
    expect(currentExercise(pair(3, 2), "a1")).toBe("a2");
    expect(currentExercise(pair(3, 3), "a1")).toBe("x");
    expect(currentExercise([entry("a1", 0, 3, "S"), entry("a2", 0, 3, "S")], null)).toBe("a1");
    expect(currentExercise([entry("a1", 1, 3, "S"), entry("a2", 0, 3, "S")], null)).toBe("a2");
  });

  test("sets removed in the logger count it done, and sets added keep it going", () => {
    expect(currentExercise([{ ...entry("a", 4, 6), planned: 4 }, entry("b", 0, 3)], null)).toBe(
      "b",
    );
    expect(currentExercise([{ ...entry("a", 3, 3), planned: 4 }, entry("b", 0, 3)], null)).toBe(
      "a",
    );
  });
});

describe("resting after a set", () => {
  const pair = (a: number, b: number) => [
    entry("a1", a, 3, "S"),
    entry("a2", b, 2, "S"),
    entry("x", 0, 3),
  ];

  test("comes after a set on its own, but not after the workout's last", () => {
    expect(restsAfter([entry("a", 0, 3)], "a")).toBe(true);
    expect(restsAfter([entry("a", 2, 3)], "a")).toBe(false);
    expect(restsAfter([entry("a", 2, 3), entry("b", 0, 3)], "a")).toBe(true);
  });

  test("waits until every member of a superset has done the round", () => {
    expect(restsAfter(pair(0, 0), "a1")).toBe(false);
    expect(restsAfter(pair(1, 0), "a2")).toBe(true);
    // The other has no sets left: nothing to go on to.
    expect(restsAfter(pair(2, 2), "a1")).toBe(true);
  });
});
