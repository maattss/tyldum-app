import { describe, expect, it } from "vite-plus/test";
import {
  expandBlueprint,
  normalizePlan,
  MAX_EXERCISES_PER_WORKOUT,
  type ProgramBlueprint,
} from "./plan.js";

function blueprint(overrides: Partial<ProgramBlueprint> = {}): ProgramBlueprint {
  return {
    name: "Test Block",
    goalType: "strength",
    daysPerWeek: 2,
    totalWeeks: 4,
    workouts: [
      {
        name: "Lower",
        dayOfWeek: 1,
        exercises: [{ exerciseName: "Back Squat", sets: 4, reps: "5", weightKg: 100, rpe: 7 }],
      },
      {
        name: "Upper",
        dayOfWeek: 4,
        exercises: [{ exerciseName: "Bench Press", sets: 3, reps: "8", rpe: 7 }],
      },
    ],
    ...overrides,
  };
}

describe("expandBlueprint", () => {
  it("produces exactly totalWeeks weeks, numbered from 1", () => {
    const plan = expandBlueprint(blueprint({ totalWeeks: 6 }));
    expect(plan.weeks).toHaveLength(6);
    expect(plan.weeks.map((w) => w.weekNumber)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("leaves week 1 exactly as prescribed", () => {
    const plan = expandBlueprint(blueprint());
    const squat = plan.weeks[0]!.workouts[0]!.exercises[0]!;
    expect(squat.weightKg).toBe(100);
    expect(squat.sets).toBe(4);
    expect(squat.rpe).toBe(7);
  });

  it("progresses prescribed weight in 2.5 kg steps", () => {
    const plan = expandBlueprint(blueprint({ totalWeeks: 3 }));
    const weights = plan.weeks.map((w) => w.workouts[0]!.exercises[0]!.weightKg);
    // 100, then +2.5%/wk snapped to the nearest plate step
    expect(weights).toEqual([100, 102.5, 105]);
  });

  it("progresses RPE instead when no weight is prescribed", () => {
    const plan = expandBlueprint(blueprint({ totalWeeks: 3 }));
    const bench = plan.weeks.map((w) => w.workouts[1]!.exercises[0]!);
    expect(bench.map((e) => e.weightKg)).toEqual([undefined, undefined, undefined]);
    expect(bench.map((e) => e.rpe)).toEqual([7, 7.5, 8]);
  });

  it("never lets RPE exceed 10", () => {
    const plan = expandBlueprint(
      blueprint({
        totalWeeks: 12,
        workouts: [
          {
            name: "Upper",
            dayOfWeek: 1,
            exercises: [{ exerciseName: "Bench Press", sets: 3, rpe: 9 }],
          },
        ],
      }),
    );
    for (const week of plan.weeks) {
      const rpe = week.workouts[0]!.exercises[0]!.rpe;
      expect(rpe).toBeLessThanOrEqual(10);
    }
  });

  it("makes the final week a deload for blocks of 4+ weeks", () => {
    const plan = expandBlueprint(blueprint({ totalWeeks: 4 }));
    expect(plan.weeks.slice(0, 3).map((w) => w.isDeload)).toEqual([false, false, false]);

    const deload = plan.weeks[3]!;
    expect(deload.isDeload).toBe(true);
    // Volume drops, intensity is preserved
    expect(deload.workouts[0]!.exercises[0]!.sets).toBe(2);
    expect(deload.workouts[0]!.exercises[0]!.weightKg).toBe(100);
    expect(deload.workouts[0]!.exercises[0]!.rpe).toBe(5);
  });

  it("does not deload a short block", () => {
    const plan = expandBlueprint(blueprint({ totalWeeks: 3 }));
    expect(plan.weeks.some((w) => w.isDeload)).toBe(false);
  });
});

describe("normalizePlan", () => {
  it("renumbers weeks so duplicates cannot break the unique constraint", () => {
    const plan = normalizePlan({
      name: "P",
      goalType: "strength",
      daysPerWeek: 1,
      weeks: [
        { weekNumber: 1, isDeload: false, workouts: [] },
        { weekNumber: 1, isDeload: false, workouts: [] },
        { weekNumber: 7, isDeload: false, workouts: [] },
      ],
    });
    expect(plan.weeks.map((w) => w.weekNumber)).toEqual([1, 2, 3]);
  });

  it("drops a second workout scheduled on the same day", () => {
    const plan = normalizePlan({
      name: "P",
      goalType: "strength",
      daysPerWeek: 3,
      weeks: [
        {
          weekNumber: 1,
          isDeload: false,
          workouts: [
            { name: "A", dayOfWeek: 2, exercises: [] },
            { name: "B", dayOfWeek: 2, exercises: [] },
            { name: "C", dayOfWeek: 5, exercises: [] },
          ],
        },
      ],
    });
    expect(plan.weeks[0]!.workouts.map((w) => w.name)).toEqual(["A", "C"]);
  });

  it("honours daysPerWeek", () => {
    const plan = normalizePlan({
      name: "P",
      goalType: "strength",
      daysPerWeek: 2,
      weeks: [
        {
          weekNumber: 1,
          isDeload: false,
          workouts: [1, 2, 3, 4].map((d) => ({
            name: `W${d}`,
            dayOfWeek: d,
            exercises: [],
          })),
        },
      ],
    });
    expect(plan.weeks[0]!.workouts).toHaveLength(2);
  });

  it("caps exercises per workout", () => {
    const plan = normalizePlan({
      name: "P",
      goalType: "strength",
      daysPerWeek: 1,
      weeks: [
        {
          weekNumber: 1,
          isDeload: false,
          workouts: [
            {
              name: "A",
              dayOfWeek: 1,
              exercises: Array.from({ length: 20 }, (_, i) => ({
                exerciseName: `Ex ${i}`,
                sets: 3,
              })),
            },
          ],
        },
      ],
    });
    expect(plan.weeks[0]!.workouts[0]!.exercises).toHaveLength(MAX_EXERCISES_PER_WORKOUT);
  });

  it("gives an exercise with no prescription a default set count", () => {
    const plan = normalizePlan({
      name: "P",
      goalType: "strength",
      daysPerWeek: 1,
      weeks: [
        {
          weekNumber: 1,
          isDeload: false,
          workouts: [
            {
              name: "A",
              dayOfWeek: 1,
              exercises: [{ exerciseName: "Plank" }],
            },
          ],
        },
      ],
    });
    expect(plan.weeks[0]!.workouts[0]!.exercises[0]!.sets).toBe(3);
  });
});
