import { and, asc, eq, sql } from "drizzle-orm";
import type {
  CompleteWorkoutInput,
  LogSetInput,
  UpdateSetInput,
} from "../../../../src/modules/training/contract.js";
import { workoutDate } from "../../../../src/modules/training/domain/dates.js";
import type { Database } from "../../../db/database.js";
import { exercises, loggedSets, programs, weeks, workoutExercises, workouts } from "../schema.js";

/** A workout in one of the user's programs, with its week and program; null otherwise. */
export async function ownWorkout(db: Database, userId: string, workoutId: number) {
  const [row] = await db
    .select({ workout: workouts, week: weeks, program: programs })
    .from(workouts)
    .innerJoin(weeks, eq(workouts.weekId, weeks.id))
    .innerJoin(programs, eq(weeks.programId, programs.id))
    .where(and(eq(workouts.id, workoutId), eq(programs.userId, userId)));

  return row ?? null;
}

/**
 * A workout with what to do and what is logged so far: everything the logger at the gym
 * needs, in three queries. Null if it is not the user's.
 */
export async function workoutDetail(db: Database, userId: string, workoutId: number) {
  const owned = await ownWorkout(db, userId, workoutId);

  if (owned === null) {
    return null;
  }

  const { workout, week, program } = owned;
  const prescriptions = await db
    .select({
      prescription: workoutExercises,
      exercise: { id: exercises.id, name: exercises.name, modality: exercises.modality },
    })
    .from(workoutExercises)
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position));
  const sets = await db
    .select({ set: loggedSets })
    .from(loggedSets)
    .innerJoin(workoutExercises, eq(loggedSets.workoutExerciseId, workoutExercises.id))
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(loggedSets.setNumber));

  return {
    ...workout,
    weekNumber: week.weekNumber,
    isDeload: week.isDeload,
    program: { id: program.id, name: program.name, totalWeeks: program.totalWeeks },
    date: workoutDate(program.startDate, week.weekNumber, workout.dayOfWeek),
    exercises: prescriptions.map(({ prescription, exercise }) => ({
      ...prescription,
      exercise,
      sets: sets.map((row) => row.set).filter((set) => set.workoutExerciseId === prescription.id),
    })),
  };
}

export type WorkoutDetail = NonNullable<Awaited<ReturnType<typeof workoutDetail>>>;

/**
 * Log a set against one of the workout's exercises. Null if the exercise is not part of
 * this workout. Without a set number it is the next set; with one it overwrites that set.
 */
export async function logSet(db: Database, workoutId: number, input: LogSetInput) {
  const { workoutExerciseId, setNumber, ...values } = input;
  const [target] = await db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(
      and(eq(workoutExercises.id, workoutExerciseId), eq(workoutExercises.workoutId, workoutId)),
    );

  if (target === undefined) {
    return null;
  }

  const number: number =
    setNumber ??
    (await db
      .select({ max: sql<number | null>`max(${loggedSets.setNumber})` })
      .from(loggedSets)
      .where(eq(loggedSets.workoutExerciseId, workoutExerciseId))
      .then(([row]) => (row?.max ?? 0) + 1));

  const [saved] = await db
    .insert(loggedSets)
    .values({ workoutExerciseId, setNumber: number, ...values })
    .onConflictDoUpdate({
      target: [loggedSets.workoutExerciseId, loggedSets.setNumber],
      set: { ...values, loggedAt: new Date() },
    })
    .returning();

  return saved!;
}

/** A logged set in one of the user's programs; null otherwise. */
async function ownSetId(db: Database, userId: string, setId: number): Promise<number | null> {
  const [row] = await db
    .select({ id: loggedSets.id })
    .from(loggedSets)
    .innerJoin(workoutExercises, eq(loggedSets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .innerJoin(weeks, eq(workouts.weekId, weeks.id))
    .innerJoin(programs, eq(weeks.programId, programs.id))
    .where(and(eq(loggedSets.id, setId), eq(programs.userId, userId)));

  return row?.id ?? null;
}

export async function updateSet(
  db: Database,
  userId: string,
  setId: number,
  input: UpdateSetInput,
) {
  if ((await ownSetId(db, userId, setId)) === null) {
    return null;
  }

  if (Object.keys(input).length === 0) {
    const [set] = await db.select().from(loggedSets).where(eq(loggedSets.id, setId));
    return set!;
  }

  const [updated] = await db
    .update(loggedSets)
    .set(input)
    .where(eq(loggedSets.id, setId))
    .returning();

  return updated!;
}

/** Whether the set existed and was the user's. */
export async function deleteSet(db: Database, userId: string, setId: number): Promise<boolean> {
  if ((await ownSetId(db, userId, setId)) === null) {
    return false;
  }

  await db.delete(loggedSets).where(eq(loggedSets.id, setId));

  return true;
}

/** Mark a workout done or skipped, or back to planned. */
export async function completeWorkout(
  db: Database,
  workoutId: number,
  input: CompleteWorkoutInput,
) {
  const [updated] = await db
    .update(workouts)
    .set({
      status: input.status,
      completedAt: input.status === "completed" ? new Date() : null,
      perceivedExertion: input.perceivedExertion ?? null,
      notes: input.notes ?? null,
    })
    .where(eq(workouts.id, workoutId))
    .returning();

  return updated!;
}
