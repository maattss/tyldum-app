import { eq } from "drizzle-orm";
import { ANIMATION_IDS } from "../../../../src/modules/training/domain/exercise-guide.js";
import type { Database } from "../../../db/database.js";
import { exerciseAnimations } from "../schema.js";

/** Where ExerciseDB serves its animations, for the one time each is copied. */
const SOURCE = "https://static.exercisedb.dev/media";

/** Whether an id is one the library uses, so nothing else is fetched or stored. */
export function knownAnimation(sourceId: string): boolean {
  return ANIMATION_IDS.includes(sourceId);
}

/**
 * One of the library's animations, from our copy, copying it from ExerciseDB first if
 * there is none yet. Null for an id the library does not use, or when there is no copy
 * and ExerciseDB does not give one.
 */
export async function exerciseAnimation(
  db: Database,
  sourceId: string,
  fetchSource: typeof fetch = fetch,
): Promise<Uint8Array | null> {
  if (!knownAnimation(sourceId)) {
    return null;
  }

  const [stored] = await db
    .select({ gif: exerciseAnimations.gif })
    .from(exerciseAnimations)
    .where(eq(exerciseAnimations.sourceId, sourceId));

  if (stored) {
    return stored.gif;
  }

  const gif = await download(sourceId, fetchSource);

  if (gif === null) {
    return null;
  }

  await db.insert(exerciseAnimations).values({ sourceId, gif }).onConflictDoNothing();
  return gif;
}

/** An animation from ExerciseDB, or null if it does not answer with a GIF. */
async function download(sourceId: string, fetchSource: typeof fetch): Promise<Uint8Array | null> {
  try {
    const response = await fetchSource(`${SOURCE}/${sourceId}.gif`, {
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return null;
    }

    const bytes = new Uint8Array(await response.arrayBuffer());

    // "GIF": a missing file comes back as an HTML page, sometimes with 200.
    return bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 ? bytes : null;
  } catch {
    return null;
  }
}
