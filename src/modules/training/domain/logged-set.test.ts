import { describe, expect, test } from "vite-plus/test";
import type { WorkoutDetail } from "../queries";
import { previousSetKey, withLoggedSet } from "./logged-set";

const set = (id: number, setNumber: number, reps: number) => ({
  id,
  workoutId: 7,
  exerciseId: 1,
  setNumber,
  reps,
  weightKg: 60,
  rpe: null,
  durationSeconds: null,
  distanceMeters: null,
  notes: null,
  loggedAt: "2026-10-19T17:00:00.000Z",
});

// Only the fields the function reads; the rest of a workout is passed through untouched.
const workout = {
  id: 7,
  exercises: [
    { exercise: { id: 1 }, sets: [set(10, 1, 8)] },
    { exercise: { id: 2 }, sets: [] },
  ],
} as unknown as WorkoutDetail;

describe("withLoggedSet", () => {
  test("adds the set to its exercise with a temporary negative id", () => {
    const next = withLoggedSet(workout, { exerciseId: 1, setNumber: 2, reps: 6, weightKg: 62.5 });
    const sets = next.exercises[0]?.sets ?? [];

    expect(sets.map((logged) => [logged.setNumber, logged.reps, logged.weightKg])).toEqual([
      [1, 8, 60],
      [2, 6, 62.5],
    ]);
    expect(sets[1]?.id).toBeLessThan(0);
    expect(next.exercises[1]).toBe(workout.exercises[1]);
  });

  test("replaces a set with the same number, and adds one with a new number after it", () => {
    const replaced = withLoggedSet(workout, { exerciseId: 1, setNumber: 1, reps: 5 });
    const appended = withLoggedSet(workout, { exerciseId: 1, setNumber: 2, reps: 5 });

    expect(replaced.exercises[0]?.sets.map((logged) => [logged.setNumber, logged.reps])).toEqual([
      [1, 5],
    ]);
    expect(appended.exercises[0]?.sets.map((logged) => logged.setNumber)).toEqual([1, 2]);
  });
});

describe("previousSetKey", () => {
  test("stays the same when the set's temporary id becomes the real one", () => {
    const temporary = withLoggedSet(workout, {
      exerciseId: 1,
      setNumber: 2,
      reps: 6,
      weightKg: 62.5,
    }).exercises[0]!.sets[1]!;
    const saved = { ...set(11, 2, 6), weightKg: 62.5 };

    expect(temporary.id).toBeLessThan(0);
    expect(previousSetKey(temporary)).toBe(previousSetKey(saved));
  });

  test("changes when the set before is logged or its numbers change", () => {
    expect(previousSetKey(undefined)).not.toBe(previousSetKey(set(10, 1, 8)));
    expect(previousSetKey(set(10, 1, 8))).not.toBe(previousSetKey(set(10, 1, 6)));
  });
});
