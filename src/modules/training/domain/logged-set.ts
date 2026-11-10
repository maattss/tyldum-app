import type { LogSetInput } from "../contract";
import type { LoggedSet, WorkoutDetail } from "../queries";

/** The workout with a set logged (or replaced, by its number) before the server says so. */
export function withLoggedSet(
  workout: WorkoutDetail,
  input: LogSetInput,
  id: number = -Date.now(),
): WorkoutDetail {
  return {
    ...workout,
    exercises: workout.exercises.map((entry) => {
      if (entry.exercise.id !== input.exerciseId) {
        return entry;
      }

      const setNumber =
        input.setNumber ?? entry.sets.reduce((max, set) => Math.max(max, set.setNumber), 0) + 1;
      const set: LoggedSet = {
        id,
        workoutId: workout.id,
        exerciseId: input.exerciseId,
        setNumber,
        reps: input.reps ?? null,
        weightKg: input.weightKg ?? null,
        rpe: input.rpe ?? null,
        durationSeconds: input.durationSeconds ?? null,
        distanceMeters: input.distanceMeters ?? null,
        notes: input.notes ?? null,
        loggedAt: new Date().toISOString(),
      };

      return {
        ...entry,
        sets: [...entry.sets.filter((logged) => logged.setNumber !== setNumber), set].sort(
          (a, b) => a.setNumber - b.setNumber,
        ),
      };
    }),
  };
}

/**
 * What a set row in the logger is keyed on beside its number: the numbers of the set
 * before it, so the row starts again from them once that set is logged (the usual next
 * set is the same again). Not that set's id: it changes from the temporary one to the
 * real one when the server answers, and the row would be rebuilt, losing what was typed
 * in it meanwhile.
 */
export function previousSetKey(
  previous: Pick<LoggedSet, "reps" | "weightKg" | "durationSeconds" | "distanceMeters"> | undefined,
): string {
  return previous === undefined
    ? ""
    : [previous.reps, previous.weightKg, previous.durationSeconds, previous.distanceMeters].join(
        "|",
      );
}
