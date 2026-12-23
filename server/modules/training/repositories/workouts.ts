import { onStack, stackFor } from "../../../../src/modules/training/domain/weight-stacks.js";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type {
  FinishWorkoutInput,
  LogSetInput,
  UpdateSetInput,
} from "../../../../src/modules/training/contract.js";
import type { IsoDate } from "../../../../src/modules/training/domain/dates.js";
import {
  liftPoints,
  liftTrend,
  type LiftSet,
} from "../../../../src/modules/training/domain/progress.js";
import { runPoints, type RunSet } from "../../../../src/modules/training/domain/runs.js";
import {
  type SetLog,
  suggestWeight,
  type Target,
} from "../../../../src/modules/training/domain/progression.js";
import type { Database } from "../../../db/database.js";
import {
  exercises,
  loggedSets,
  phases,
  sessionExercises,
  sessions,
  workoutExercises,
  workouts,
} from "../schema.js";
import { ownedRow } from "../../../db/owned.js";

export type Workout = typeof workouts.$inferSelect;

export async function ownWorkout(
  db: Database,
  userId: string,
  workoutId: number,
): Promise<Workout | null> {
  const [workout] = await db
    .select()
    .from(workouts)
    .where(ownedRow(workouts, userId, workoutId));

  return workout ?? null;
}

/** The workout started and not yet finished, if any: a unique index keeps it to one. */
export async function inProgressWorkout(db: Database, userId: string): Promise<Workout | null> {
  const [workout] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.userId, userId), eq(workouts.state, "in_progress")))
    .orderBy(desc(workouts.id))
    .limit(1);

  return workout ?? null;
}

/**
 * Start a session today, or carry on with the one already started: going to the gym with
 * an unfinished workout from last time means finishing or deleting it first.
 */
export async function startWorkout(
  db: Database,
  userId: string,
  session: { id: number; label: string; name: string },
  programId: number,
  performedOn: IsoDate,
): Promise<Workout> {
  const [workout] = await db
    .insert(workouts)
    .values({
      userId,
      programId,
      sessionId: session.id,
      label: session.label,
      name: session.name,
      performedOn,
    })
    // One already in progress, perhaps from a tap a moment ago: carry on with that one.
    .onConflictDoNothing()
    .returning();

  return workout ?? (await inProgressWorkout(db, userId))!;
}

/** Completed workouts, newest first, with how many sets each logged. */
export async function listWorkouts(db: Database, userId: string, limit = 20) {
  return db
    .select({
      id: workouts.id,
      label: workouts.label,
      name: workouts.name,
      performedOn: workouts.performedOn,
      state: workouts.state,
      sessionId: workouts.sessionId,
      perceivedExertion: workouts.perceivedExertion,
      rating: workouts.rating,
      sets: sql<number>`(select count(*)::int from ${loggedSets} where ${loggedSets.workoutId} = ${workouts.id})`,
    })
    .from(workouts)
    .where(and(eq(workouts.userId, userId), ne(workouts.state, "in_progress")))
    .orderBy(desc(workouts.performedOn), desc(workouts.id))
    .limit(limit);
}

/** The latest completed workout, optionally of one of the given sessions. */
export async function lastCompletedWorkout(
  db: Database,
  userId: string,
  sessionIds?: number[],
): Promise<Workout | null> {
  if (sessionIds?.length === 0) {
    return null;
  }

  const [workout] = await db
    .select()
    .from(workouts)
    .where(
      and(
        eq(workouts.userId, userId),
        eq(workouts.state, "completed"),
        sessionIds ? inArray(workouts.sessionId, sessionIds) : undefined,
      ),
    )
    .orderBy(desc(workouts.performedOn), desc(workouts.id))
    .limit(1);

  return workout ?? null;
}

/** The last day each session was done, for the sessions given; ones never done are left out. */
export async function lastDoneBySession(
  db: Database,
  userId: string,
  sessionIds: number[],
): Promise<Record<number, IsoDate>> {
  if (sessionIds.length === 0) {
    return {};
  }

  const rows = await db
    .select({ sessionId: workouts.sessionId, on: sql<IsoDate>`max(${workouts.performedOn})` })
    .from(workouts)
    .where(
      and(
        eq(workouts.userId, userId),
        eq(workouts.state, "completed"),
        inArray(workouts.sessionId, sessionIds),
      ),
    )
    .groupBy(workouts.sessionId);

  return Object.fromEntries(rows.map((row) => [row.sessionId!, row.on]));
}

/** How many workouts were completed between two dates, both included. */
export async function completedBetween(db: Database, userId: string, from: IsoDate, to: IsoDate) {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(workouts)
    .where(
      and(
        eq(workouts.userId, userId),
        eq(workouts.state, "completed"),
        gte(workouts.performedOn, from),
        lte(workouts.performedOn, to),
      ),
    );

  return row?.count ?? 0;
}

/** The days of the finished workouts from a day on, for the week and its streak. */
export async function completedDatesSince(db: Database, userId: string, from: IsoDate) {
  const rows = await db
    .select({ performedOn: workouts.performedOn })
    .from(workouts)
    .where(
      and(
        eq(workouts.userId, userId),
        eq(workouts.state, "completed"),
        gte(workouts.performedOn, from),
      ),
    );

  return rows.map((row) => row.performedOn);
}

/** The latest finished workouts with every set, for the coach's prompt. */
export async function recentWorkoutsWithSets(db: Database, userId: string, limit = 10) {
  const recent = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.userId, userId), ne(workouts.state, "in_progress")))
    .orderBy(desc(workouts.performedOn), desc(workouts.id))
    .limit(limit);

  return withSets(db, recent.reverse());
}

/** One workout with its sets, as recentWorkoutsWithSets gives them; null if not the user's. */
export async function workoutWithSets(db: Database, userId: string, workoutId: number) {
  const workout = await ownWorkout(db, userId, workoutId);

  return workout === null ? null : (await withSets(db, [workout]))[0]!;
}

async function withSets(db: Database, list: Workout[]) {
  const sets = list.length
    ? await db
        .select({
          workoutId: loggedSets.workoutId,
          exercise: exercises.name,
          reps: loggedSets.reps,
          weightKg: loggedSets.weightKg,
          durationSeconds: loggedSets.durationSeconds,
          distanceMeters: loggedSets.distanceMeters,
          rpe: loggedSets.rpe,
          notes: loggedSets.notes,
        })
        .from(loggedSets)
        .innerJoin(exercises, eq(loggedSets.exerciseId, exercises.id))
        .where(
          inArray(
            loggedSets.workoutId,
            list.map((workout) => workout.id),
          ),
        )
        .orderBy(asc(loggedSets.exerciseId), asc(loggedSets.setNumber))
    : [];

  return list.map((workout) => ({
    ...workout,
    sets: sets.filter((set) => set.workoutId === workout.id),
  }));
}

/** The phase a session belongs to: which sets count, and whether it is a deload. */
type PhaseScope = { id: number; deload: boolean };

/** A set as last logged: what the progression rule reads, and a run's time and distance. */
type LastSet = SetLog & RunSet;

/**
 * The sets logged for each exercise the last time it was done before a workout, among
 * completed workouts matching `scope`.
 */
async function lastSets(
  db: Database,
  userId: string,
  scope: SQL | undefined,
  before: Pick<Workout, "performedOn" | "id">,
  exerciseIds: number[],
): Promise<Map<number, LastSet[]>> {
  const sets = new Map<number, LastSet[]>();

  if (exerciseIds.length === 0) {
    return sets;
  }

  const rows = await db
    .select({
      exerciseId: loggedSets.exerciseId,
      workoutId: workouts.id,
      reps: loggedSets.reps,
      weightKg: loggedSets.weightKg,
      durationSeconds: loggedSets.durationSeconds,
      distanceMeters: loggedSets.distanceMeters,
    })
    .from(loggedSets)
    .innerJoin(workouts, eq(loggedSets.workoutId, workouts.id))
    .innerJoin(sessions, eq(workouts.sessionId, sessions.id))
    .innerJoin(phases, eq(sessions.phaseId, phases.id))
    .where(
      and(
        eq(workouts.userId, userId),
        eq(workouts.state, "completed"),
        scope,
        inArray(loggedSets.exerciseId, exerciseIds),
        or(
          lt(workouts.performedOn, before.performedOn),
          and(eq(workouts.performedOn, before.performedOn), lt(workouts.id, before.id)),
        ),
      ),
    )
    .orderBy(desc(workouts.performedOn), desc(workouts.id), asc(loggedSets.setNumber));
  const latest = new Map<number, number>();

  for (const row of rows) {
    const workoutId = latest.get(row.exerciseId) ?? row.workoutId;

    latest.set(row.exerciseId, workoutId);

    if (workoutId === row.workoutId) {
      sets.set(row.exerciseId, [
        ...(sets.get(row.exerciseId) ?? []),
        {
          reps: row.reps,
          weightKg: row.weightKg,
          durationSeconds: row.durationSeconds,
          distanceMeters: row.distanceMeters,
        },
      ]);
    }
  }

  return sets;
}

/**
 * What the progression rule reads for each exercise: the sets from the last time in this
 * phase (so the first heavy session in December is judged by December, not November's
 * volume) and, for an exercise not yet done in the phase, the last time in an earlier
 * phase that was not a deload, for a phase without target weights to start from.
 */
async function history(
  db: Database,
  userId: string,
  phase: PhaseScope,
  before: Pick<Workout, "performedOn" | "id">,
  exerciseIds: number[],
) {
  const inPhase = await lastSets(db, userId, eq(sessions.phaseId, phase.id), before, exerciseIds);
  const earlier = await lastSets(
    db,
    userId,
    and(ne(sessions.phaseId, phase.id), eq(phases.deload, false)),
    before,
    exerciseIds.filter((id) => !inPhase.has(id)),
  );

  return {
    suggest: (target: Target, exercise: { id: number; name: string }) =>
      suggestWeight(target, inPhase.get(exercise.id) ?? [], {
        earlier: earlier.get(exercise.id) ?? [],
        deload: phase.deload,
        stack: stackFor(exercise.name),
      }),
    /** The sets the suggestion came from, for "last time" in the logger. */
    last: (exerciseId: number) => inPhase.get(exerciseId) ?? earlier.get(exerciseId) ?? [],
  };
}

/**
 * Today's weight for each exercise of a session not yet started, keyed by the session
 * exercise's id: what the logger will suggest once it is. Counts every workout finished
 * up to and including the day.
 */
export async function suggestedWeights(
  db: Database,
  userId: string,
  phase: PhaseScope,
  prescriptions: (Target & { id: number; exerciseId: number; exercise: { name: string } })[],
  on: string,
): Promise<Record<number, number | null>> {
  const past = await history(
    db,
    userId,
    phase,
    // After every workout of the day: ids are Postgres integers, so its largest.
    { performedOn: on, id: 2_147_483_647 },
    prescriptions.map((prescription) => prescription.exerciseId),
  );

  return Object.fromEntries(
    prescriptions.map((prescription) => [
      prescription.id,
      past.suggest(prescription, {
        id: prescription.exerciseId,
        name: prescription.exercise.name,
      }).weightKg,
    ]),
  );
}

/**
 * A workout with what to do and what is logged: each of the session's exercises with its
 * targets (or the workout's own, when it was changed for the day), today's suggested
 * weight and the sets so far, plus any exercise logged that the plan does not list. Null
 * if it is not the user's.
 */
export async function workoutDetail(db: Database, userId: string, workoutId: number) {
  const workout = await ownWorkout(db, userId, workoutId);

  if (workout === null) {
    return null;
  }

  // The session, its exercises and the sets so far, at once: each needs only the workout.
  const sessionId = workout.sessionId;
  const [[row], planned, own, sets] = await Promise.all([
    sessionId
      ? db
          .select({ session: sessions, phase: { id: phases.id, deload: phases.deload } })
          .from(sessions)
          .innerJoin(phases, eq(sessions.phaseId, phases.id))
          .where(eq(sessions.id, sessionId))
      : [],
    sessionId
      ? db
          .select({
            prescription: sessionExercises,
            exercise: { id: exercises.id, name: exercises.name, modality: exercises.modality },
          })
          .from(sessionExercises)
          .innerJoin(exercises, eq(sessionExercises.exerciseId, exercises.id))
          .where(eq(sessionExercises.sessionId, sessionId))
          .orderBy(asc(sessionExercises.position))
      : [],
    db
      .select({
        prescription: workoutExercises,
        exercise: { id: exercises.id, name: exercises.name, modality: exercises.modality },
      })
      .from(workoutExercises)
      .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
      .where(eq(workoutExercises.workoutId, workout.id))
      .orderBy(asc(workoutExercises.position)),
    db
      .select({
        set: loggedSets,
        exercise: { id: exercises.id, name: exercises.name, modality: exercises.modality },
      })
      .from(loggedSets)
      .innerJoin(exercises, eq(loggedSets.exerciseId, exercises.id))
      .where(eq(loggedSets.workoutId, workout.id))
      .orderBy(asc(loggedSets.setNumber)),
  ]);
  const session = row?.session;
  // The day's own plan wins over the session's; keys differ, so a row is never mistaken
  // for the other table's.
  const changed = own.length > 0;
  const prescriptions = (changed ? own : planned).map(({ prescription, exercise }) => ({
    key: `${changed ? "w" : "p"}${prescription.id}`,
    prescription,
    exercise,
  }));
  const past = row
    ? await history(
        db,
        userId,
        row.phase,
        workout,
        prescriptions.map(({ exercise }) => exercise.id),
      )
    : null;
  const listed = new Set(prescriptions.map((row) => row.exercise.id));
  const extras = [
    ...new Map(
      sets
        .filter((row) => !listed.has(row.exercise.id))
        .map((row) => [row.exercise.id, row.exercise]),
    ).values(),
  ];

  return {
    ...workout,
    sessionNotes: session?.notes ?? null,
    /** Whether today's exercises were changed from the session's, for today only. */
    changedForToday: changed,
    exercises: [
      ...prescriptions.map(({ key, prescription, exercise }) => {
        return {
          key,
          exercise,
          target: prescription,
          last: past?.last(exercise.id) ?? [],
          // A weight in a change for today is the coach's, over the progression rule's;
          // on a cable or machine, the nearest the stack has.
          suggestion:
            changed && prescription.targetWeightKg !== null
              ? {
                  weightKg: coachWeight(prescription.targetWeightKg, exercise.name),
                  reason: "coach" as const,
                }
              : (past?.suggest(prescription, exercise) ?? null),
          sets: sets.filter((row) => row.exercise.id === exercise.id).map((row) => row.set),
        };
      }),
      ...extras.map((exercise) => ({
        key: `e${exercise.id}`,
        exercise,
        target: null,
        last: [],
        suggestion: null,
        sets: sets.filter((row) => row.exercise.id === exercise.id).map((row) => row.set),
      })),
    ],
  };
}

function coachWeight(weightKg: number, exerciseName: string): number {
  const stack = stackFor(exerciseName);

  return stack === null ? weightKg : onStack(weightKg, stack);
}

export type WorkoutDetail = NonNullable<Awaited<ReturnType<typeof workoutDetail>>>;

/**
 * Log a set, or overwrite the set with that number. Null when the exercise is neither in
 * the shared library nor the user's own.
 */
export async function logSet(db: Database, userId: string, workoutId: number, input: LogSetInput) {
  const { exerciseId, setNumber, ...values } = input;
  const [exercise] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(eq(exercises.id, exerciseId), or(isNull(exercises.userId), eq(exercises.userId, userId))),
    );

  if (exercise === undefined) {
    return null;
  }

  const [saved] = await db
    .insert(loggedSets)
    .values({ workoutId, exerciseId, setNumber, ...values })
    .onConflictDoUpdate({
      target: [loggedSets.workoutId, loggedSets.exerciseId, loggedSets.setNumber],
      set: { ...values, loggedAt: new Date() },
    })
    .returning();

  return saved!;
}

/** A logged set of the user's; null otherwise. */
async function ownSetId(db: Database, userId: string, setId: number): Promise<number | null> {
  const [row] = await db
    .select({ id: loggedSets.id })
    .from(loggedSets)
    .innerJoin(workouts, eq(loggedSets.workoutId, workouts.id))
    .where(and(eq(loggedSets.id, setId), eq(workouts.userId, userId)));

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

export async function deleteSet(db: Database, userId: string, setId: number): Promise<boolean> {
  if ((await ownSetId(db, userId, setId)) === null) {
    return false;
  }

  await db.delete(loggedSets).where(eq(loggedSets.id, setId));

  return true;
}

/**
 * Finish a workout as done or skipped, or open it again. Effort and notes change only when
 * sent, so opening a workout again to fix a set keeps them. Null when opening it again
 * would make a second workout in progress.
 */
export async function finishWorkout(
  db: Database,
  userId: string,
  workoutId: number,
  input: FinishWorkoutInput,
): Promise<Workout | null> {
  if (input.state === "in_progress") {
    const open = await inProgressWorkout(db, userId);

    if (open !== null && open.id !== workoutId) {
      return null;
    }
  }

  const [updated] = await db
    .update(workouts)
    .set({
      state: input.state,
      completedAt: input.state === "completed" ? new Date() : null,
      ...(input.perceivedExertion !== undefined && { perceivedExertion: input.perceivedExertion }),
      ...(input.rating !== undefined && { rating: input.rating }),
      ...(input.notes !== undefined && { notes: input.notes }),
    })
    .where(eq(workouts.id, workoutId))
    .returning();

  return updated!;
}

export async function deleteWorkout(db: Database, workoutId: number): Promise<void> {
  await db.delete(workouts).where(eq(workouts.id, workoutId));
}

/** How far back the progress per lift looks. */
const PROGRESS_WEEKS = 16;

/**
 * How each lift has gone over the last weeks: its best set per workout (as an estimated
 * one-rep max) and whether that is rising, stalled or falling. Lifts with two or more
 * weighted workouts, the most trained first. And how each kind of run has gone, by its
 * time, distance and pace.
 */
export async function trainingProgress(db: Database, userId: string, today: string) {
  const since = new Date(`${today}T00:00:00Z`);

  since.setUTCDate(since.getUTCDate() - PROGRESS_WEEKS * 7);

  const rows = await db
    .select({
      exerciseId: exercises.id,
      exercise: exercises.name,
      modality: exercises.modality,
      workoutId: workouts.id,
      date: workouts.performedOn,
      reps: loggedSets.reps,
      weightKg: loggedSets.weightKg,
      durationSeconds: loggedSets.durationSeconds,
      distanceMeters: loggedSets.distanceMeters,
    })
    .from(loggedSets)
    .innerJoin(workouts, eq(loggedSets.workoutId, workouts.id))
    .innerJoin(exercises, eq(loggedSets.exerciseId, exercises.id))
    .where(
      and(
        eq(workouts.userId, userId),
        eq(workouts.state, "completed"),
        gte(workouts.performedOn, since.toISOString().slice(0, 10)),
      ),
    );
  const byExercise = new Map<
    number,
    {
      name: string;
      cardio: boolean;
      workouts: Map<number, { date: string; sets: (LiftSet & RunSet)[] }>;
    }
  >();

  for (const row of rows) {
    const exercise = byExercise.get(row.exerciseId) ?? {
      name: row.exercise,
      cardio: row.modality === "cardio",
      workouts: new Map(),
    };
    const workout = exercise.workouts.get(row.workoutId) ?? { date: row.date, sets: [] };

    workout.sets.push(row);
    exercise.workouts.set(row.workoutId, workout);
    byExercise.set(row.exerciseId, exercise);
  }

  const all = [...byExercise].map(([exerciseId, exercise]) => ({
    exerciseId,
    name: exercise.name,
    cardio: exercise.cardio,
    workouts: [...exercise.workouts.values()],
  }));
  const mostTrained = <T extends { name: string; points: unknown[] }>(a: T, b: T) =>
    b.points.length - a.points.length || a.name.localeCompare(b.name);

  return {
    lifts: all
      .filter(({ cardio }) => !cardio)
      .map(({ exerciseId, name, workouts }) => {
        const points = liftPoints(workouts);

        return { exerciseId, name, points, trend: liftTrend(points) };
      })
      .filter((lift) => lift.points.length >= 2)
      .toSorted(mostTrained),
    runs: all
      .filter(({ cardio }) => cardio)
      .map(({ exerciseId, name, workouts }) => ({ exerciseId, name, points: runPoints(workouts) }))
      .filter((run) => run.points.length > 0)
      .toSorted(mostTrained),
  };
}

export type TrainingProgress = Awaited<ReturnType<typeof trainingProgress>>;
