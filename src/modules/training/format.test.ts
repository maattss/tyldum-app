import { describe, expect, test } from "vite-plus/test";
import { describeTargets, formatDuration, parseDecimal } from "./format";

const none = {
  targetSets: null,
  targetReps: null,
  targetWeightKg: null,
  targetRpe: null,
  targetDurationSeconds: null,
  targetDistanceMeters: null,
};

describe("describeTargets", () => {
  test("strength: sets × reps, weight and RPE in the language's number format", () => {
    expect(
      describeTargets(
        { ...none, targetSets: 4, targetReps: "5", targetWeightKg: 62.5, targetRpe: 7.5 },
        "no",
      ),
    ).toBe("4 × 5 · 62,5 kg · RPE 7,5");
  });

  test("added weight reads as added", () => {
    expect(
      describeTargets({ ...none, targetSets: 3, targetReps: "6", targetWeightKg: 5 }, "no", {
        added: true,
      }),
    ).toBe("3 × 6 · +5 kg");
  });

  test("a hold: the duration per set", () => {
    expect(describeTargets({ ...none, targetSets: 3, targetDurationSeconds: 45 }, "en")).toBe(
      "3 × 0:45",
    );
  });

  test("sets without reps say how many sets", () => {
    expect(describeTargets({ ...none, targetSets: 4, targetRpe: 8 }, "no")).toBe("4 sett · RPE 8");
    expect(describeTargets({ ...none, targetSets: 4, targetRpe: 8 }, "en")).toBe("4 sets · RPE 8");
  });

  test("cardio: duration and distance", () => {
    expect(
      describeTargets({ ...none, targetDurationSeconds: 1800, targetDistanceMeters: 5000 }, "en"),
    ).toBe("30 min · 5 km");
  });
});

describe("formatDuration", () => {
  test("rests as minutes and seconds, sessions as minutes", () => {
    expect(formatDuration(90)).toBe("1:30");
    expect(formatDuration(45)).toBe("0:45");
    expect(formatDuration(2700)).toBe("45 min");
  });
});

describe("parseDecimal", () => {
  test("takes either decimal mark", () => {
    expect(parseDecimal("62,5")).toBe(62.5);
    expect(parseDecimal(" 62.5 ")).toBe(62.5);
    expect(parseDecimal("100")).toBe(100);
  });

  test("empty is null and nonsense is NaN", () => {
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNaN();
    expect(parseDecimal("-5")).toBeNaN();
  });
});
