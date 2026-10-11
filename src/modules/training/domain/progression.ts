/**
 * The progression rule: keep the weight until every set reaches the top of the rep target,
 * then add the exercise's increment (2.5 kg unless it says otherwise). A deload or a
 * stall is a decision made by hand, not by this rule.
 */

/** The reps every set must reach: "6" is 6, "6-8" is 8. Null for "AMRAP" or no target. */
export function topReps(reps: string | null): number | null {
  const numbers = (reps ?? "").match(/\d+/g);

  return numbers ? Number(numbers[numbers.length - 1]) : null;
}

export type Target = {
  targetSets: number | null;
  targetReps: string | null;
  targetWeightKg: number | null;
  incrementKg: number;
};

export type SetLog = { reps: number | null; weightKg: number | null };

export type Suggestion = {
  weightKg: number | null;
  /** start: the program's weight; repeat: not all reps yet; increase: all reps made. */
  reason: "start" | "repeat" | "increase";
};

/**
 * Today's weight for an exercise, from the sets logged for it last time. Sets without
 * both reps and weight say nothing about whether the reps were made, so they are left out.
 */
export function suggestWeight(target: Target, last: SetLog[]): Suggestion {
  const weighted = last.filter((set) => set.weightKg !== null && set.reps !== null);

  if (weighted.length === 0) {
    return { weightKg: target.targetWeightKg, reason: "start" };
  }

  // The working weight is the heaviest used; lighter sets were warm-ups or back-offs.
  const working = Math.max(...weighted.map((set) => set.weightKg!));
  const top = topReps(target.targetReps);
  const neededSets = target.targetSets ?? weighted.length;
  const madeSets = weighted.filter(
    (set) => set.weightKg === working && top !== null && (set.reps ?? 0) >= top,
  ).length;

  return madeSets >= neededSets && top !== null
    ? { weightKg: working + target.incrementKg, reason: "increase" }
    : { weightKg: working, reason: "repeat" };
}
