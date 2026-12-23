import { useState } from "react";

/**
 * What a workout in progress keeps on the phone beside its logged sets: the chosen
 * exercise, sets added or removed for today, the rest under way, and how it went as typed
 * so far. In localStorage rather than sessionStorage, as an iPhone closes the app between
 * sets and starts it afresh. Dropped when the workout is finished, skipped or discarded.
 */
const prefix = (workoutId: number) => `training:workout:${workoutId}:`;

function read<T>(key: string, initial: T, valid: (value: T) => boolean): T {
  try {
    const saved = localStorage.getItem(key);
    const value = saved === null ? initial : (JSON.parse(saved) as T);

    return valid(value) ? value : initial;
  } catch {
    return initial;
  }
}

/** State kept for a workout under a name; a value no longer `valid` starts afresh. */
export function useKept<T>(
  workoutId: number,
  name: string,
  initial: T,
  valid: (value: T) => boolean = () => true,
) {
  const key = prefix(workoutId) + name;
  const [value, setValue] = useState<T>(() => read(key, initial, valid));

  function keep(next: T) {
    setValue(next);

    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage full or blocked: kept for as long as the page is open.
    }
  }

  return [value, keep] as const;
}

/** Done with a workout: nothing about it is kept on the phone any longer. */
export function dropKept(workoutId: number) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix(workoutId))) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Blocked storage: nothing was kept.
  }
}
