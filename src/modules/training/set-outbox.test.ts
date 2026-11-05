import { beforeEach, describe, expect, it } from "vite-plus/test";
import { ApiError } from "../../lib/api/client";
import {
  addPendingSet,
  flushPendingSets,
  type PendingSet,
  pendingSets,
  refusedForGood,
  removePendingSet,
  resetPendingSetsCache,
} from "./set-outbox";

/** localStorage as a phone keeps it: here a plain map, kept between "app starts". */
const stored = new Map<string, string>();

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  },
});

const squat = { exerciseId: 7, setNumber: 1, reps: 5, weightKg: 85 };

/** The app closed and opened again: only what is in storage is left. */
function restart() {
  resetPendingSetsCache();
}

beforeEach(() => {
  stored.clear();
  restart();
});

describe("the set outbox", () => {
  it("keeps a logged set across a restart until it is saved", () => {
    addPendingSet(3, squat);
    restart();

    expect(pendingSets().map((set) => set.input)).toEqual([squat]);

    removePendingSet(pendingSets()[0]!.key);
    restart();

    expect(pendingSets()).toEqual([]);
  });

  it("keeps one entry per set, the latest logged", () => {
    addPendingSet(3, squat);
    addPendingSet(3, { ...squat, reps: 4 });
    addPendingSet(3, { ...squat, setNumber: 2 });

    expect(pendingSets().map((set) => [set.input.setNumber, set.input.reps])).toEqual([
      [1, 4],
      [2, 5],
    ]);
  });

  it("sends what waits, and stops at a network error to try again later", async () => {
    addPendingSet(3, squat);
    addPendingSet(3, { ...squat, setNumber: 2 });
    const sent: PendingSet[] = [];
    let online = false;
    const send = async (set: PendingSet) => {
      if (!online) {
        throw new TypeError("Load failed");
      }

      sent.push(set);
    };

    expect(await flushPendingSets(send, refusedForGood)).toBe(0);
    expect(pendingSets()).toHaveLength(2);

    online = true;

    expect(await flushPendingSets(send, refusedForGood)).toBe(2);
    expect(sent.map((set) => set.input.setNumber)).toEqual([1, 2]);
    expect(pendingSets()).toEqual([]);
  });

  it("drops a set the server refuses for good, and keeps one after a 401 or 5xx", async () => {
    addPendingSet(3, squat);
    addPendingSet(4, squat);

    await flushPendingSets(async (set) => {
      throw new ApiError(set.workoutId === 3 ? 404 : 401);
    }, refusedForGood);

    expect(pendingSets().map((set) => set.workoutId)).toEqual([4]);
    expect(refusedForGood(new ApiError(503))).toBe(false);
    expect(refusedForGood(new TypeError("Load failed"))).toBe(false);
  });
});
