import { ApiError } from "../../lib/api/client";
import type { LogSetInput } from "./contract";

/**
 * Sets logged but not yet saved, kept on the phone until the server has them.
 *
 * TanStack Query holds a request made without a connection until the phone is back
 * online, but only in memory: closing the app in the gym's dead spot lost the set. Each
 * set is noted here when it is logged and dropped once saved (or refused), and whatever
 * is left is sent again when the app starts or the connection returns (see
 * SetOutboxSync). Sending one twice is harmless: saving a set is an upsert by its number.
 */
export type PendingSet = {
  key: string;
  workoutId: number;
  input: LogSetInput;
  /** Its temporary id while shown as logged, negative; the same each time it is drawn. */
  id: number;
};

const STORAGE_KEY = "training:set-outbox";

let cache: PendingSet[] | null = null;
const listeners = new Set<() => void>();

/** What is waiting, oldest first. The same array until it changes, for React. */
export function pendingSets(): PendingSet[] {
  if (cache === null) {
    try {
      cache = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as PendingSet[];
    } catch {
      cache = [];
    }
  }

  return cache;
}

function save(next: PendingSet[]) {
  cache = next;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the set still waits in memory, as before.
  }

  for (const listener of listeners) {
    listener();
  }
}

/** The key a set is filed under: one per set of a workout, so a later log replaces it. */
export function pendingKey(workoutId: number, input: LogSetInput): string {
  return `${workoutId}:${input.exerciseId}:${input.setNumber ?? "next"}`;
}

export function addPendingSet(workoutId: number, input: LogSetInput) {
  const key = pendingKey(workoutId, input);

  save([
    ...pendingSets().filter((set) => set.key !== key),
    { key, workoutId, input, id: -Date.now() },
  ]);
}

/** Done with a set: saved, or refused by the server for good. */
export function removePendingSet(key: string) {
  if (pendingSets().some((set) => set.key === key)) {
    save(pendingSets().filter((set) => set.key !== key));
  }
}

export function subscribePendingSets(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Send what is waiting, oldest first, and drop what the server answered: saved, or
 * refused with a 4xx (the workout is gone or not this account's), which would only fail
 * again. Stops at the first network error or 5xx, to try again later. Returns how many
 * were saved.
 */
export async function flushPendingSets(
  send: (set: PendingSet) => Promise<void>,
  isFinal: (error: unknown) => boolean,
): Promise<number> {
  let saved = 0;

  for (const set of pendingSets()) {
    try {
      await send(set);
      saved += 1;
    } catch (error) {
      if (!isFinal(error)) {
        break;
      }
    }

    removePendingSet(set.key);
  }

  return saved;
}

/**
 * Whether the server refused a set for good (the workout is gone or not this account's,
 * or the set is invalid), so keeping it would only fail again. Not a network error, a
 * 5xx, or a 401: the session may simply have ended, and the set goes after signing in.
 */
export function refusedForGood(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    ![401, 408, 429].includes(error.status)
  );
}

/** For tests: forget the cached copy, so the next read is from storage. */
export function resetPendingSetsCache() {
  cache = null;
}
