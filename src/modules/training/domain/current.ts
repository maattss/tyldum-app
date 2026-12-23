/**
 * Which exercise of a workout is the one you are on: its "Log set" is the page's main
 * button. Normally the first with a planned set still to log; "Do now" on another makes
 * that one current instead (a machine was free, a bench was taken) until its sets are done.
 *
 * Supersets go as a pair: within one, the member with the fewest sets logged is next, so
 * A1 and A2 alternate, and choosing either member chooses the pair.
 */

type Entry = {
  key: string;
  sets: readonly unknown[];
  target: { targetSets: number | null; superset: string | null } | null;
  /** Sets added or removed in the logger for today, over the target's count. */
  planned?: number;
};

/** How many sets an exercise has today: as changed in the logger, else its target's. */
export function plannedSets(entry: Entry): number {
  return entry.planned ?? entry.target?.targetSets ?? 1;
}

export function setsLeft(entry: Entry): boolean {
  return entry.sets.length < plannedSets(entry);
}

/**
 * Of the entry and its superset, the member to do next: the one with the fewest sets
 * logged, the earliest on a tie. None once all of them are done.
 */
function nextInGroup(entries: readonly Entry[], entry: Entry): Entry | undefined {
  const letter = entry.target?.superset;

  return entries
    .filter((other) => (letter ? other.target?.superset === letter : other === entry))
    .filter(setsLeft)
    .reduce<Entry | undefined>(
      (next, other) => (next === undefined || other.sets.length < next.sets.length ? other : next),
      undefined,
    );
}

export function currentExercise(
  entries: readonly Entry[],
  chosen: string | null,
): string | undefined {
  const picked = entries.find((entry) => entry.key === chosen);
  const first = entries.find(setsLeft);

  return (
    (picked && nextInGroup(entries, picked))?.key ?? (first && nextInGroup(entries, first))?.key
  );
}

/**
 * Whether to rest once a set of the exercise is logged (`entries` as they are before it).
 * Not between the exercises of a superset: the rest comes when every member has done the
 * round. And not after the workout's last set.
 */
export function restsAfter(entries: readonly Entry[], key: string): boolean {
  const after = entries.map((entry) =>
    entry.key === key ? { ...entry, sets: [...entry.sets, null] } : entry,
  );
  const done = after.find((entry) => entry.key === key);
  const letter = done?.target?.superset;

  return (
    after.some(setsLeft) &&
    !(
      letter &&
      after.some(
        (other) =>
          other !== done &&
          other.target?.superset === letter &&
          setsLeft(other) &&
          other.sets.length < done.sets.length,
      )
    )
  );
}
