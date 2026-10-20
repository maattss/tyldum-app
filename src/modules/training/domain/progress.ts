/**
 * How a lift is going: its best set of each workout as an estimated one-rep max, and
 * whether that is rising, holding or falling. For the log's progress list and the coach.
 *
 * The estimate is Epley's (weight × (1 + reps / 30)), from sets of 1 to 12 reps: past
 * that it says more about endurance than strength. It compares one workout with another
 * of the same lift; it is not a max to test.
 */

export type LiftSet = { reps: number | null; weightKg: number | null };

export type LiftWorkout = { date: string; sets: LiftSet[] };

export type LiftPoint = {
  date: string;
  /** The best set's estimated one-rep max, in kilograms, to one decimal. */
  estimate: number;
  /** That set as it was done. */
  top: { weightKg: number; reps: number };
};

export type LiftTrend =
  /** A new best in the last three workouts. */
  | { kind: "rising" }
  /** No new best since `since`, three workouts or more ago. */
  | { kind: "stalled"; since: string }
  /** The last three are all clearly under the best (more than 5 %). */
  | { kind: "falling"; since: string }
  /** Fewer than three workouts: too early to say. */
  | { kind: "new" };

/** Most reps a set may have to count for strength. */
const MAX_REPS = 12;

/** How far under the best the last workouts must be to count as falling. */
const FALLING = 0.95;

/** The window that decides rising or not: the last three workouts. */
const RECENT = 3;

export function estimateMax(weightKg: number, reps: number): number {
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/** Each workout's best set, oldest first; workouts without a weighted set are left out. */
export function liftPoints(workouts: readonly LiftWorkout[]): LiftPoint[] {
  const points: LiftPoint[] = [];

  for (const workout of workouts.toSorted((a, b) => (a.date < b.date ? -1 : 1))) {
    let best: LiftPoint | null = null;

    for (const { reps, weightKg } of workout.sets) {
      if (reps === null || weightKg === null || weightKg <= 0 || reps < 1 || reps > MAX_REPS) {
        continue;
      }

      const estimate = estimateMax(weightKg, reps);

      if (best === null || estimate > best.estimate) {
        best = { date: workout.date, estimate, top: { weightKg, reps } };
      }
    }

    if (best !== null) {
      points.push(best);
    }
  }

  return points;
}

export function liftTrend(points: readonly LiftPoint[]): LiftTrend {
  if (points.length < RECENT) {
    return { kind: "new" };
  }

  // Where the best so far was set, ties going to the earliest: matching it is not a new best.
  let bestIndex = 0;

  points.forEach((point, index) => {
    if (point.estimate > points[bestIndex]!.estimate) {
      bestIndex = index;
    }
  });

  const recent = points.slice(-RECENT);
  const best = points[bestIndex]!;

  if (bestIndex >= points.length - RECENT) {
    return { kind: "rising" };
  }

  if (recent.every((point) => point.estimate < best.estimate * FALLING)) {
    return { kind: "falling", since: points[bestIndex + 1]!.date };
  }

  return { kind: "stalled", since: points[bestIndex + 1]!.date };
}
