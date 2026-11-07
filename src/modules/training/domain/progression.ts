import { onStack, type WeightStack } from "./weight-stacks.js";

/**
 * The progression rule: keep the weight until every set reaches the top of the rep target,
 * then add the exercise's increment (2.5 kg unless it says otherwise).
 *
 * A new phase starts from its own target weight; without one, from the last working weight
 * in an earlier phase, so a heavy block picks up where the one before it ended. A deload
 * phase takes about 85 % of that and never adds weight.
 *
 * On a cable or machine stack (`stack`), a weight is always one the stack has: an
 * increase is its next weight up, and the others its nearest.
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
  /**
   * start: the program's weight; repeat: not all reps yet; increase: all reps made;
   * carried: the last weight from an earlier phase; deload: eased off from that; coach:
   * set for today by the coach, in a change for today only.
   */
  reason: "start" | "repeat" | "increase" | "carried" | "deload" | "coach";
};

/** How much of the last working weight a deload phase uses. */
export const DELOAD_SHARE = 0.85;

/** Sets with both reps and weight: the others say nothing about whether the reps were made. */
function weighed(sets: SetLog[]) {
  return sets.filter((set) => set.weightKg !== null && set.reps !== null);
}

/** The heaviest weight used: lighter sets were warm-ups or back-offs. */
function workingWeight(sets: SetLog[]): number {
  return Math.max(...sets.map((set) => set.weightKg!));
}

/**
 * Today's weight for an exercise, from the sets logged for it last time in this phase
 * (`last`) and, for a phase's first time, the last time in an earlier phase (`earlier`).
 */
export function suggestWeight(
  target: Target,
  last: SetLog[],
  {
    earlier = [],
    deload = false,
    stack = null,
  }: { earlier?: SetLog[]; deload?: boolean; stack?: WeightStack | null } = {},
): Suggestion {
  const suggestion = byRule(target, last, earlier, deload);

  if (stack === null || suggestion.weightKg === null) {
    return suggestion;
  }

  return {
    ...suggestion,
    weightKg:
      suggestion.reason === "increase"
        ? onStack(suggestion.weightKg - target.incrementKg, stack, "above")
        : suggestion.reason === "deload"
          ? onStack(suggestion.weightKg, stack, "atMost")
          : onStack(suggestion.weightKg, stack),
  };
}

function byRule(target: Target, last: SetLog[], earlier: SetLog[], deload: boolean): Suggestion {
  const weighted = weighed(last);

  if (weighted.length === 0) {
    const before = weighed(earlier);

    if (deload && before.length > 0) {
      const eased = (workingWeight(before) * DELOAD_SHARE) / target.incrementKg;

      return { weightKg: Math.round(eased) * target.incrementKg, reason: "deload" };
    }

    if (target.targetWeightKg === null && before.length > 0) {
      return { weightKg: workingWeight(before), reason: "carried" };
    }

    return { weightKg: target.targetWeightKg, reason: "start" };
  }

  const working = workingWeight(weighted);

  // A deload holds its weight, whatever the reps.
  if (deload) {
    return { weightKg: working, reason: "repeat" };
  }

  const top = topReps(target.targetReps);
  const neededSets = target.targetSets ?? weighted.length;
  const madeSets = weighted.filter(
    (set) => set.weightKg === working && top !== null && (set.reps ?? 0) >= top,
  ).length;

  return madeSets >= neededSets && top !== null
    ? { weightKg: working + target.incrementKg, reason: "increase" }
    : { weightKg: working, reason: "repeat" };
}
