import { describe, expect, test } from "vite-plus/test";
import { suggestWeight } from "./progression";
import { describeStacks, onStack, stackFor } from "./weight-stacks";

const cable = stackFor("Pallof Press")!;
const station = stackFor("Seated Cable Row")!;

describe("weight stacks", () => {
  test("cable and machine exercises have a stack; free weights do not", () => {
    expect(cable.weights).toContain(21.25);
    expect(station.weights.slice(0, 4)).toEqual([5, 7.5, 12, 14.5]);
    expect(station.weights[station.weights.length - 1]).toBe(140.5);
    expect(stackFor("Leg Curls")?.weights).toEqual([
      5, 10, 15, 20, 25, 32, 39, 46, 53, 60, 67, 74, 81, 88, 95,
    ]);
    expect(stackFor("Lat Pulldown")!.weights).toEqual([
      5, 12.5, 20, 27.5, 35, 42.5, 50, 60, 70, 80, 90, 100, 110, 120, 130,
    ]);
    expect(stackFor("Leg Press")!.weights).toEqual([
      15, 25, 35, 45, 55, 65, 75, 85, 95, 105, 115, 125, 135, 145, 155, 165, 175, 185, 195,
    ]);
    expect(stackFor("Leg Extensions")).toBe(stackFor("Leg Press"));
    expect(stackFor("Back Squat")).toBeNull();
  });

  test("a weight goes to the nearest, the lighter when halfway", () => {
    expect(onStack(13.75, cable)).toBe(12.5);
    expect(onStack(22.5, cable)).toBe(21.25);
    expect(onStack(55, station)).toBe(54);
    expect(onStack(61, station)).toBe(61);
    expect(onStack(1, cable)).toBe(2.5);
    expect(onStack(60, cable)).toBe(47.5);
  });

  test("the next one up, and the heaviest not over", () => {
    expect(onStack(17.5, cable, "above")).toBe(21.25);
    expect(onStack(13.75, cable, "above")).toBe(15);
    expect(onStack(47.5, cable, "above")).toBe(47.5);
    expect(onStack(51, station, "atMost")).toBe(49.5);
  });

  test("the coach is told the stacks", () => {
    expect(describeStacks()).toContain("Pallof Press");
    expect(describeStacks()).toContain("21.25");
  });
});

describe("kettlebells for lunges", () => {
  const bells = stackFor("Lunges")!;
  const lunges = { targetSets: 3, targetReps: "10", targetWeightKg: null, incrementKg: 2.5 };

  test("go up a kettlebell at a time, per hand, not 2.5 kg", () => {
    expect(bells.weights.slice(0, 5)).toEqual([8, 12, 16, 20, 24]);
    expect(
      suggestWeight(
        lunges,
        [10, 10, 10].map((reps) => ({ reps, weightKg: 12 })),
        {
          stack: bells,
        },
      ),
    ).toEqual({ weightKg: 16, reason: "increase" });
    expect(describeStacks()).toContain("kettlebells");
  });
});

describe("the progression rule on a stack", () => {
  const target = { targetSets: 2, targetReps: "10", targetWeightKg: 12.5, incrementKg: 2.5 };
  const made = (weightKg: number) => [
    { reps: 10, weightKg },
    { reps: 10, weightKg },
  ];

  test("adds the stack's next weight, not a fixed increment", () => {
    expect(suggestWeight(target, made(17.5), { stack: cable })).toEqual({
      weightKg: 21.25,
      reason: "increase",
    });
    expect(suggestWeight({ ...target, incrementKg: 1.25 }, made(12.5), { stack: cable })).toEqual({
      weightKg: 15,
      reason: "increase",
    });
    // Without a stack, as before.
    expect(suggestWeight({ ...target, incrementKg: 1.25 }, made(12.5)).weightKg).toBe(13.75);
  });

  test("a weight off the stack is set to the nearest, and a deload to one not over", () => {
    expect(suggestWeight(target, [{ reps: 8, weightKg: 13.75 }], { stack: cable })).toEqual({
      weightKg: 12.5,
      reason: "repeat",
    });
    expect(suggestWeight({ ...target, targetWeightKg: 55 }, [], { stack: station }).weightKg).toBe(
      54,
    );
    expect(
      suggestWeight(target, [], { earlier: made(61), deload: true, stack: station }).weightKg,
    ).toBe(49.5);
  });
});
