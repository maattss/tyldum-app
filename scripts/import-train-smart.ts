import { and, eq, isNull, or } from "drizzle-orm";
import { parseArgs } from "node:util";
import postgres from "postgres";
import { authUsers } from "../server/db/auth-schema.js";
import { getDatabase } from "../server/db/client.js";
import {
  chatMessages,
  checkIns,
  exercises,
  loggedSets,
  programs,
  weeks,
  workoutExercises,
  workouts,
} from "../server/db/schema.js";

/**
 * Copy one person's training from train-smart's Supabase database into this one, once:
 *
 *   TRAIN_SMART_DATABASE_URL=… npm run import:train-smart -- --email you@example.com          # dry run
 *   TRAIN_SMART_DATABASE_URL=… npm run import:train-smart -- --email you@example.com --apply  # copy
 *
 * train-smart is only read, inside a read-only transaction. The account must exist here
 * and have no training yet, so running it twice cannot duplicate anything. Every id is new
 * here (integers rather than uuids), so each row is re-pointed at its copied parent.
 * Exercises from train-smart's built-in library are matched to this library by name;
 * the user's own, and any built-in one this library lacks, become the user's own here.
 */
const { values } = parseArgs({
  options: {
    email: { type: "string" },
    "train-smart-email": { type: "string" },
    apply: { type: "boolean", default: false },
  },
});

const email = values.email;
const sourceEmail = values["train-smart-email"] ?? email;
const sourceUrl = process.env.TRAIN_SMART_DATABASE_URL;

if (!email || !sourceUrl) {
  console.error(
    "Usage: TRAIN_SMART_DATABASE_URL=… npm run import:train-smart -- --email you@example.com " +
      "[--train-smart-email other@example.com] [--apply]",
  );
  process.exit(1);
}

// Supabase's pooler (PgBouncer in transaction mode) cannot keep prepared statements.
const sql = postgres(sourceUrl, { prepare: false, max: 1 });
const target = getDatabase();

type SourceExercise = {
  id: string;
  name: string;
  modality: "strength" | "cardio" | "mobility";
  description: string | null;
  muscle_groups: string[] | null;
  equipment: string[] | null;
  created_by_id: string | null;
};

// Everything is read up front in one read-only transaction, so the copy is of one moment.
const source = await sql.begin("read only", async (tx) => {
  const [user] = await tx<{ id: string }[]>`select id from users where email = ${sourceEmail!}`;

  if (!user) {
    return null;
  }

  const programRows =
    await tx`select * from programs where user_id = ${user.id} order by created_at`;
  const programIds = programRows.map((row) => row.id as string);
  const weekRows = programIds.length
    ? await tx`select * from weeks where program_id in ${tx(programIds)} order by week_number`
    : [];
  const weekIds = weekRows.map((row) => row.id as string);
  const workoutRows = weekIds.length
    ? await tx`select * from workouts where week_id in ${tx(weekIds)} order by day_of_week`
    : [];
  const workoutIds = workoutRows.map((row) => row.id as string);
  const prescriptionRows = workoutIds.length
    ? await tx`select * from workout_exercises where workout_id in ${tx(workoutIds)} order by position`
    : [];
  const prescriptionIds = prescriptionRows.map((row) => row.id as string);
  const setRows = prescriptionIds.length
    ? await tx`select * from logged_sets where workout_exercise_id in ${tx(prescriptionIds)} order by set_number`
    : [];
  const exerciseIds = [...new Set(prescriptionRows.map((row) => row.exercise_id as string))];
  const exerciseRows = await tx<SourceExercise[]>`
    select id, name, modality, description, muscle_groups, equipment, created_by_id
    from exercises
    where created_by_id = ${user.id}
      ${exerciseIds.length ? tx`or id in ${tx(exerciseIds)}` : tx``}`;
  const checkInRows =
    await tx`select * from check_ins where user_id = ${user.id} order by created_at`;
  const messageRows =
    await tx`select * from chat_messages where user_id = ${user.id} order by created_at`;

  return {
    programRows,
    weekRows,
    workoutRows,
    prescriptionRows,
    setRows,
    exerciseRows,
    checkInRows,
    messageRows,
  };
});

await sql.end();

if (source === null) {
  console.error(`No account ${sourceEmail} in train-smart's database.`);
  process.exit(1);
}

const [user] = await target
  .select({ id: authUsers.id })
  .from(authUsers)
  .where(eq(authUsers.email, email));

if (!user) {
  console.error(`No account ${email} here; create it first with npm run user:create.`);
  process.exit(1);
}

const [existing] = await target
  .select({ id: programs.id })
  .from(programs)
  .where(eq(programs.userId, user.id))
  .limit(1);

if (existing) {
  console.error(`${email} already has training here; nothing was copied.`);
  process.exit(1);
}

// Our workouts are one per day of the week; train-smart allowed two on a day.
const seenDays = new Set<string>();
const clashes = source.workoutRows.filter((row) => {
  const key = `${row.week_id}:${row.day_of_week}`;
  const clash = seenDays.has(key);
  seenDays.add(key);
  return clash;
});

const counts = {
  programs: source.programRows.length,
  weeks: source.weekRows.length,
  workouts: source.workoutRows.length,
  "workout exercises": source.prescriptionRows.length,
  "logged sets": source.setRows.length,
  "own exercises": source.exerciseRows.filter((row) => row.created_by_id !== null).length,
  "check-ins": source.checkInRows.length,
  "chat messages": source.messageRows.length,
};

console.log(`train-smart ${sourceEmail} → ${email} here:`);
console.table(counts);

if (clashes.length > 0) {
  console.error(
    `${clashes.length} workout(s) share a day with another in the same week, which this app ` +
      "cannot hold. Move them in train-smart first; nothing was copied.",
  );
  process.exit(1);
}

const active = source.programRows.filter((row) => row.status === "active");

if (active.length > 1) {
  console.warn(`${active.length} active programs; only the newest stays active here.`);
}

if (!values.apply) {
  console.log("Dry run: nothing was written. Run again with --apply to copy.");
  process.exit(0);
}

const toNumber = (value: unknown) => (value === null || value === undefined ? null : Number(value));
const toDate = (value: unknown) =>
  value === null || value === undefined ? null : new Date(value as string);
const toIsoDate = (value: unknown) =>
  value instanceof Date ? value.toISOString().slice(0, 10) : (value as string | null);

await target.transaction(async (tx) => {
  // Exercises: match by name to this library or the user's own, otherwise add as theirs.
  const library = await tx
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(or(isNull(exercises.userId), eq(exercises.userId, user.id)));
  const byName = new Map(library.map((row) => [row.name.toLowerCase(), row.id]));
  const exerciseIds = new Map<string, number>();

  for (const row of source.exerciseRows) {
    let id = byName.get(row.name.toLowerCase());

    if (id === undefined) {
      const [created] = await tx
        .insert(exercises)
        .values({
          userId: user.id,
          name: row.name,
          modality: row.modality,
          description: row.description,
          muscleGroups: row.muscle_groups ?? [],
          equipment: row.equipment ?? [],
        })
        .returning({ id: exercises.id });
      id = created!.id;
      byName.set(row.name.toLowerCase(), id);
    }

    exerciseIds.set(row.id, id);
  }

  const newestActive = active.at(-1)?.id;
  const programIds = new Map<string, number>();

  for (const row of source.programRows) {
    const [created] = await tx
      .insert(programs)
      .values({
        userId: user.id,
        name: row.name,
        description: row.description,
        goalType: row.goal_type,
        targetDate: toIsoDate(row.target_date),
        daysPerWeek: row.days_per_week,
        totalWeeks: row.total_weeks,
        startDate: toIsoDate(row.start_date)!,
        status: row.status === "active" && row.id !== newestActive ? "archived" : row.status,
        createdAt: toDate(row.created_at)!,
        updatedAt: toDate(row.updated_at)!,
      })
      .returning({ id: programs.id });
    programIds.set(row.id, created!.id);
  }

  const weekIds = new Map<string, number>();

  for (const row of source.weekRows) {
    const [created] = await tx
      .insert(weeks)
      .values({
        programId: programIds.get(row.program_id)!,
        weekNumber: row.week_number,
        // train-smart's week notes were never shown; they join the focus if there are any.
        focus: [row.focus, row.notes].filter(Boolean).join(" — ") || null,
        isDeload: row.is_deload,
      })
      .returning({ id: weeks.id });
    weekIds.set(row.id, created!.id);
  }

  const workoutIds = new Map<string, number>();

  for (const row of source.workoutRows) {
    const [created] = await tx
      .insert(workouts)
      .values({
        weekId: weekIds.get(row.week_id)!,
        name: row.name,
        dayOfWeek: row.day_of_week,
        status: row.status,
        completedAt: toDate(row.completed_at),
        perceivedExertion: row.perceived_exertion,
        notes: row.notes,
      })
      .returning({ id: workouts.id });
    workoutIds.set(row.id, created!.id);
  }

  const prescriptionIds = new Map<string, number>();

  for (const row of source.prescriptionRows) {
    const [created] = await tx
      .insert(workoutExercises)
      .values({
        workoutId: workoutIds.get(row.workout_id)!,
        exerciseId: exerciseIds.get(row.exercise_id)!,
        position: row.position,
        targetSets: row.target_sets,
        targetReps: row.target_reps,
        targetWeightKg: toNumber(row.target_weight_kg),
        targetRpe: toNumber(row.target_rpe),
        restSeconds: row.rest_seconds,
        targetDurationSeconds: row.target_duration_seconds,
        targetDistanceMeters: row.target_distance_meters,
        notes: row.notes,
      })
      .returning({ id: workoutExercises.id });
    prescriptionIds.set(row.id, created!.id);
  }

  if (source.setRows.length > 0) {
    await tx.insert(loggedSets).values(
      source.setRows.map((row) => ({
        workoutExerciseId: prescriptionIds.get(row.workout_exercise_id)!,
        setNumber: row.set_number,
        reps: row.reps,
        weightKg: toNumber(row.weight_kg),
        rpe: toNumber(row.rpe),
        durationSeconds: row.duration_seconds,
        distanceMeters: row.distance_meters,
        notes: row.notes,
        loggedAt: toDate(row.logged_at)!,
      })),
    );
  }

  if (source.checkInRows.length > 0) {
    await tx.insert(checkIns).values(
      source.checkInRows.map((row) => ({
        userId: user.id,
        weekId: weekIds.get(row.week_id)!,
        fatigueLevel: row.fatigue_level,
        sleepQuality: row.sleep_quality,
        availableDays: row.available_days,
        notes: row.notes,
        createdAt: toDate(row.created_at)!,
      })),
    );
  }

  if (source.messageRows.length > 0) {
    await tx.insert(chatMessages).values(
      source.messageRows.map((row) => ({
        userId: user.id,
        programId: row.program_id ? (programIds.get(row.program_id) ?? null) : null,
        role: row.role,
        content: row.content,
        createdAt: toDate(row.created_at)!,
      })),
    );
  }
});

// Compare what landed with what was read.
const copied = await target
  .select({ id: programs.id })
  .from(programs)
  .where(eq(programs.userId, user.id));
const copiedSets = await target
  .select({ id: loggedSets.id })
  .from(loggedSets)
  .innerJoin(workoutExercises, eq(loggedSets.workoutExerciseId, workoutExercises.id))
  .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
  .innerJoin(weeks, eq(workouts.weekId, weeks.id))
  .innerJoin(programs, and(eq(weeks.programId, programs.id), eq(programs.userId, user.id)));

console.log(
  `Copied ${copied.length}/${counts.programs} programs and ${copiedSets.length}/${counts["logged sets"]} logged sets.`,
);
process.exit(0);
