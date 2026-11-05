import { beforeAll, describe, expect, test } from "vite-plus/test";
import { animationId } from "../../../../src/modules/training/domain/exercise-guide.js";
import type { Database } from "../../../db/database.js";
import { createTestDatabase } from "../../../test/database.js";
import { exerciseAnimation } from "./animations.js";

let db: Database;

beforeAll(async () => {
  db = await createTestDatabase();
});

const squat = animationId("back squat")!;
const bench = animationId("bench press")!;
const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 2, 3]);

/** ExerciseDB as a fake, counting how often it is asked. */
function source(answer: () => Response) {
  const calls: string[] = [];
  const fetchSource = (async (url: string) => {
    calls.push(url);
    return answer();
  }) as typeof fetch;

  return { calls, fetchSource };
}

describe("exerciseAnimation", () => {
  test("copies an animation once, then serves our copy", async () => {
    const { calls, fetchSource } = source(() => new Response(gif));

    expect(await exerciseAnimation(db, squat, fetchSource)).toEqual(gif);
    expect(await exerciseAnimation(db, squat, fetchSource)).toEqual(gif);
    expect(calls).toEqual([`https://static.exercisedb.dev/media/${squat}.gif`]);
  });

  test("refuses an id the library does not use, without asking ExerciseDB", async () => {
    const { calls, fetchSource } = source(() => new Response(gif));

    expect(await exerciseAnimation(db, "not-ours", fetchSource)).toBeNull();
    expect(calls).toEqual([]);
  });

  test("stores nothing when ExerciseDB answers with something that is not a GIF", async () => {
    const page = source(() => new Response("<!doctype html>", { status: 200 }));

    expect(await exerciseAnimation(db, bench, page.fetchSource)).toBeNull();

    const missing = source(() => new Response("", { status: 404 }));

    expect(await exerciseAnimation(db, bench, missing.fetchSource)).toBeNull();

    // So a later try can still copy it.
    const working = source(() => new Response(gif));

    expect(await exerciseAnimation(db, bench, working.fetchSource)).toEqual(gif);
  });
});
