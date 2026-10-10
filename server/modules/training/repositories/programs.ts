import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import {
  currentWeekNumber,
  startOfIsoWeek,
  type IsoDate,
} from "../../../../src/modules/training/domain/dates.js";
import type { ProgramStatus } from "../../../../src/modules/training/domain/kinds.js";
import {
  normalizeWorkouts,
  type PlannedExercise,
  type PlannedWorkout,
  type ProgramPlan,
} from "../../../../src/modules/training/domain/plan.js";
import type { Database } from "../../../db/database.js";
import { exercises, loggedSets, programs, weeks, workoutExercises, workouts } from "../schema.js";

/** A database, or a transaction on one: both take the same queries. */
type Executor = Pick<Database, "select" | "insert" | "update" | "delete">;

export type Program = typeof programs.$inferSelect;

/** One of the user's programs, or null if there is no such program or it is not theirs. */
export async function ownProgram(
  db: Database,
  userId: string,
  programId: number,
): Promise<Program | null> {
  const [program] = await db
    .select()
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.userId, userId)));

  return program ?? null;
}

export async function activeProgram(db: Database, userId: string): Promise<Program | null> {
  const [program] = await db
    .select()
    .from(programs)
    .where(and(eq(programs.userId, userId), eq(programs.status, "active")))
    .orderBy(desc(programs.createdAt))
    .limit(1);

  return program ?? null;
}

/** A week in one of the user's programs, with that program; null otherwise. */
export async function ownWeek(db: Database, userId: string, weekId: number) {
  const [row] = await db
    .select({ week: weeks, program: programs })
    .from(weeks)
    .innerJoin(programs, eq(weeks.programId, programs.id))
    .where(and(eq(weeks.id, weekId), eq(programs.userId, userId)));

  return row ?? null;
}

/** The week of a program the calendar is in today, or null if the program lacks it. */
export async function currentWeek(db: Database, program: Program) {
  const weekNumber = currentWeekNumber(program.startDate, program.totalWeeks);
  const [week] = await db
    .select()
    .from(weeks)
    .where(and(eq(weeks.programId, program.id), eq(weeks.weekNumber, weekNumber)));

  return week ?? null;
}

export async function listPrograms(db: Database, userId: string) {
  const rows = await db
    .select()
    .from(programs)
    .where(eq(programs.userId, userId))
    .orderBy(desc(programs.createdAt));

  return rows.map((program) => ({
    ...program,
    currentWeek: currentWeekNumber(program.startDate, program.totalWeeks),
  }));
}

/**
 * A program with every week, workout and prescription, and how many sets are logged
 * against each prescription. Four queries whatever the program's size.
 */
export async function programTree(db: Database, program: Program) {
  const weekRows = await db
    .select()
    .from(weeks)
    .where(eq(weeks.programId, program.id))
    .orderBy(asc(weeks.weekNumber));
  const workoutRows = weekRows.length
    ? await db
        .select()
        .from(workouts)
        .where(
          inArray(
            workouts.weekId,
            weekRows.map((week) => week.id),
          ),
        )
        .orderBy(asc(workouts.dayOfWeek))
    : [];
  const prescriptionRows = workoutRows.length
    ? await db
        .select({
          prescription: workoutExercises,
          exercise: { id: exercises.id, name: exercises.name, modality: exercises.modality },
          loggedSets: sql<number>`(select count(*)::int from ${loggedSets} where ${loggedSets.workoutExerciseId} = ${workoutExercises.id})`,
        })
        .from(workoutExercises)
        .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
        .where(
          inArray(
            workoutExercises.workoutId,
            workoutRows.map((workout) => workout.id),
          ),
        )
        .orderBy(asc(workoutExercises.position))
    : [];

  return {
    ...program,
    currentWeek: currentWeekNumber(program.startDate, program.totalWeeks),
    weeks: weekRows.map((week) => ({
      ...week,
      workouts: workoutRows
        .filter((workout) => workout.weekId === week.id)
        .map((workout) => ({
          ...workout,
          exercises: prescriptionRows
            .filter((row) => row.prescription.workoutId === workout.id)
            .map((row) => ({
              ...row.prescription,
              exercise: row.exercise,
              loggedSets: row.loggedSets,
            })),
        })),
    })),
  };
}

export type ProgramTree = Awaited<ReturnType<typeof programTree>>;

export async function updateProgram(
  db: Database,
  userId: string,
  programId: number,
  changes: { name?: string; description?: string | null; status?: ProgramStatus },
): Promise<Program> {
  return db.transaction(async (tx) => {
    // Activating a program retires the one that was active, so there is only ever one.
    if (changes.status === "active") {
      await tx
        .update(programs)
        .set({ status: "archived" })
        .where(and(eq(programs.userId, userId), eq(programs.status, "active")));
    }

    const [updated] = await tx
      .update(programs)
      .set(changes)
      .where(and(eq(programs.id, programId), eq(programs.userId, userId)))
      .returning();

    return updated!;
  });
}

export async function deleteProgram(
  db: Database,
  userId: string,
  programId: number,
): Promise<void> {
  await db.delete(programs).where(and(eq(programs.id, programId), eq(programs.userId, userId)));
}

/**
 * The ids of exercises by name, case-insensitively, adding to the user's own library any
 * the library lacks. Without that, an exercise the AI names but the library lacks would
 * silently drop out of the plan the user was shown.
 */
export async function resolveExerciseIds(
  db: Executor,
  userId: string,
  names: string[],
): Promise<Map<string, number>> {
  const wanted = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  const ids = new Map<string, number>();

  if (wanted.length === 0) {
    return ids;
  }

  // The library the user draws on is small enough to match in memory. Their own exercises
  // come last, so one of theirs wins over a built-in one of the same name.
  const library = await db
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(or(isNull(exercises.userId), eq(exercises.userId, userId)))
    .orderBy(sql`${exercises.userId} nulls first`);

  for (const row of library) {
    ids.set(row.name.toLowerCase(), row.id);
  }

  const missing = wanted.filter((name) => !ids.has(name.toLowerCase()));
  // Two spellings of one new name ("Sled Push", "sled push") become one exercise.
  const toCreate = [...new Map(missing.map((name) => [name.toLowerCase(), name])).values()];

  if (toCreate.length > 0) {
    const created = await db
      .insert(exercises)
      .values(toCreate.map((name) => ({ name, userId })))
      .returning({ id: exercises.id, name: exercises.name });

    for (const row of created) {
      ids.set(row.name.toLowerCase(), row.id);
    }
  }

  return ids;
}

async function insertWorkouts(
  db: Executor,
  weekId: number,
  planned: PlannedWorkout[],
  exerciseIds: Map<string, number>,
): Promise<void> {
  for (const workout of planned) {
    const [created] = await db
      .insert(workouts)
      .values({ weekId, name: workout.name, dayOfWeek: workout.dayOfWeek })
      .returning({ id: workouts.id });
    const rows = workout.exercises.flatMap((exercise, index) =>
      prescriptionRow(created!.id, index + 1, exercise, exerciseIds),
    );

    if (rows.length > 0) {
      await db.insert(workoutExercises).values(rows);
    }
  }
}

function prescriptionRow(
  workoutId: number,
  position: number,
  exercise: PlannedExercise,
  exerciseIds: Map<string, number>,
) {
  const exerciseId = exerciseIds.get(exercise.exerciseName.trim().toLowerCase());

  if (exerciseId === undefined) {
    return [];
  }

  return [
    {
      workoutId,
      exerciseId,
      position,
      targetSets: exercise.sets ?? null,
      targetReps: exercise.reps ?? null,
      targetWeightKg: exercise.weightKg ?? null,
      targetRpe: exercise.rpe ?? null,
      restSeconds: exercise.restSeconds ?? null,
      targetDurationSeconds: exercise.durationSeconds ?? null,
      targetDistanceMeters: exercise.distanceMeters ?? null,
      notes: exercise.notes ?? null,
    },
  ];
}

const exerciseNames = (planned: PlannedWorkout[]) =>
  planned.flatMap((workout) => workout.exercises.map((exercise) => exercise.exerciseName));

/**
 * Store a plan as the user's active program, archiving the one before it. One transaction,
 * so a half-written program is never visible.
 */
export async function createProgramFromPlan(
  db: Database,
  userId: string,
  plan: ProgramPlan,
  { startDate = startOfIsoWeek() }: { startDate?: IsoDate } = {},
): Promise<Program> {
  return db.transaction(async (tx) => {
    await tx
      .update(programs)
      .set({ status: "archived" })
      .where(and(eq(programs.userId, userId), eq(programs.status, "active")));

    const [program] = await tx
      .insert(programs)
      .values({
        userId,
        name: plan.name,
        description: plan.description ?? null,
        goalType: plan.goalType,
        daysPerWeek: plan.daysPerWeek,
        totalWeeks: plan.weeks.length,
        startDate,
      })
      .returning();
    const exerciseIds = await resolveExerciseIds(
      tx,
      userId,
      plan.weeks.flatMap((week) => exerciseNames(week.workouts)),
    );

    for (const week of plan.weeks) {
      const [created] = await tx
        .insert(weeks)
        .values({
          programId: program!.id,
          weekNumber: week.weekNumber,
          focus: week.focus ?? null,
          isDeload: week.isDeload,
        })
        .returning({ id: weeks.id });

      await insertWorkouts(tx, created!.id, week.workouts, exerciseIds);
    }

    return program!;
  });
}

/**
 * Replace every workout in a week, as accepting a coach's proposal does. A replace rather
 * than a diff, so accepting the same proposal twice leaves the same week. Sets logged
 * against the old workouts go with them.
 */
export async function replaceWeekWorkouts(
  db: Database,
  userId: string,
  weekId: number,
  planned: PlannedWorkout[],
): Promise<number> {
  const normalized = normalizeWorkouts(planned);

  return db.transaction(async (tx) => {
    await tx.delete(workouts).where(eq(workouts.weekId, weekId));

    const exerciseIds = await resolveExerciseIds(tx, userId, exerciseNames(normalized));
    await insertWorkouts(tx, weekId, normalized, exerciseIds);

    return normalized.length;
  });
}
