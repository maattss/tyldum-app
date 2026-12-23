/**
 * Runs, and other training measured in time and distance: how each has gone, by its pace.
 * The progression rule and the one-rep max say nothing about them.
 */

export type RunSet = { durationSeconds: number | null; distanceMeters: number | null };

export type RunPoint = {
  date: string;
  durationSeconds: number;
  distanceMeters: number;
  /** Seconds a kilometre, over the whole run. */
  pace: number;
};

/** Seconds a kilometre, or null when the time or the distance was not logged. */
export function paceOf({ durationSeconds, distanceMeters }: RunSet): number | null {
  return durationSeconds && distanceMeters
    ? Math.round(durationSeconds / (distanceMeters / 1000))
    : null;
}

/**
 * Each workout's run, oldest first: its sets added up. A set without both a time and a
 * distance has no pace, and is left out.
 */
export function runPoints(workouts: readonly { date: string; sets: RunSet[] }[]): RunPoint[] {
  return workouts
    .toSorted((a, b) => (a.date < b.date ? -1 : 1))
    .flatMap(({ date, sets }): RunPoint[] => {
      const measured = sets.filter((set) => paceOf(set) !== null);
      const total = {
        durationSeconds: measured.reduce((sum, set) => sum + set.durationSeconds!, 0),
        distanceMeters: measured.reduce((sum, set) => sum + set.distanceMeters!, 0),
      };
      const pace = paceOf(total);

      return pace === null ? [] : [{ date, ...total, pace }];
    });
}
