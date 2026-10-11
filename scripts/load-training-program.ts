import { eq } from "drizzle-orm";
import { parseArgs } from "node:util";
import { authUsers } from "../server/db/auth-schema.js";
import { getDatabase } from "../server/db/client.js";
import {
  loadProgram,
  resolveExerciseIds,
} from "../server/modules/training/repositories/programs.js";
import { PROGRAMS, programBySlug } from "../src/modules/training/programs/index.js";

/**
 * Load a program written in src/modules/training/programs into one account:
 *
 *   npm run training:load -- --email you@example.com --program season-2026          # dry run
 *   npm run training:load -- --email you@example.com --program season-2026 --apply  # load
 *   … --apply --replace   # swap in an edited definition, while nothing is logged on it
 *
 * Refuses a program the account already has (by its slug), so running it twice changes
 * nothing, unless --replace is given and no workout has been logged on it yet. The dry
 * run checks that every exercise it names is in the library.
 */
const { values } = parseArgs({
  options: {
    email: { type: "string" },
    program: { type: "string" },
    apply: { type: "boolean", default: false },
    replace: { type: "boolean", default: false },
  },
});
const definition = values.program ? programBySlug(values.program) : undefined;

if (!values.email || !definition) {
  console.error(
    "Usage: npm run training:load -- --email you@example.com --program <slug> [--apply] [--replace]\n" +
      `Programs: ${PROGRAMS.map((program) => program.slug).join(", ")}`,
  );
  process.exit(1);
}

const db = getDatabase();
const [user] = await db
  .select({ id: authUsers.id })
  .from(authUsers)
  .where(eq(authUsers.email, values.email));

if (!user) {
  console.error(`No account ${values.email}.`);
  process.exit(1);
}

const sessions = definition.phases.flatMap((phase) =>
  phase.sessions.map((session) => `${phase.name}/${session.label}`),
);
const names = [
  ...definition.phases.flatMap((phase) =>
    phase.sessions.flatMap((session) => session.exercises.map((e) => e.exercise)),
  ),
  ...(definition.history ?? []).flatMap((entry) => entry.exercises.map((e) => e.exercise)),
];

// Throws, naming them, if any exercise is not in the library.
await resolveExerciseIds(db, user.id, names);

console.log(`${definition.name} (${definition.slug}) for ${values.email}:`);
console.log(`  ${definition.phases.length} phase(s), sessions ${sessions.join(", ")}`);
console.log(`  ${definition.history?.length ?? 0} logged workout(s) of history`);

if (!values.apply) {
  console.log("Dry run: nothing was written. Run again with --apply to load it.");
  process.exit(0);
}

const program = await loadProgram(db, user.id, definition, { replace: values.replace });

console.log(
  program === "has_workouts"
    ? "Workouts are logged on it, so it was not replaced; change it through the coach."
    : program
      ? `Loaded as program ${program.id}.`
      : "Already loaded; nothing was changed. Use --replace to swap in an edited definition.",
);
process.exit(0);
