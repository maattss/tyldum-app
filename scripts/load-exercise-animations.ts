import { getDatabase } from "../server/db/client.js";
import { exerciseAnimation } from "../server/modules/training/repositories/animations.js";
import { ANIMATION_IDS } from "../src/modules/training/domain/exercise-guide.js";

/**
 * Copy every animation the exercise library uses from ExerciseDB into our database:
 *
 *   npm run training:animations
 *
 * The app copies each one the first time it is asked for anyway; this does them all
 * ahead, so none waits on ExerciseDB in the gym. Ones already copied are left as they are.
 */
const db = getDatabase();
const missing: string[] = [];

for (const id of ANIMATION_IDS) {
  if ((await exerciseAnimation(db, id)) === null) {
    missing.push(id);
  }
}

console.log(
  `${ANIMATION_IDS.length - missing.length} of ${ANIMATION_IDS.length} animations stored.`,
);

if (missing.length > 0) {
  console.error(`ExerciseDB gave none for: ${missing.join(", ")}`);
  process.exit(1);
}
