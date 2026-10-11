import { and, asc, desc, eq, inArray, isNull, lte, ne, or } from "drizzle-orm";
import type { IsoDate } from "../../../../src/modules/training/domain/dates.js";
import type { ProgramStatus } from "../../../../src/modules/training/domain/kinds.js";
import type { PlannedExercise } from "../../../../src/modules/training/domain/plan.js";
import { currentPhase } from "../../../../src/modules/training/domain/rotation.js";
import type {
  ExerciseDefinition,
  ProgramDefinition,
} from "../../../../src/modules/training/programs/types.js";
import type { Database } from "../../../db/database.js";
import {
  exercises,
  loggedSets,
  phases,
  programs,
  sessionExercises,
  sessions,
  workouts,
} from "../schema.js";

export type Program = typeof programs.$inferSelect;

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

/**
 * The program to train from today: the latest that has started and is not archived, so a
 * winter program loaded ahead of time takes over on its start date. Before any has
 * started, the next one to start.
 */
export async function currentProgram(
  db: Database,
  userId: string,
  today: IsoDate,
): Promise<Program | null> {
  const mine = and(eq(programs.userId, userId), ne(programs.status, "archived"));
  const [started] = await db
    .select()
    .from(programs)
    .where(and(mine, lte(programs.startsOn, today)))
    .orderBy(desc(programs.startsOn), desc(programs.id))
    .limit(1);

  if (started) {
    return started;
  }

  const [upcoming] = await db
    .select()
    .from(programs)
    .where(mine)
    .orderBy(asc(programs.startsOn))
    .limit(1);

  return upcoming ?? null;
}

export async function listPrograms(db: Database, userId: string): Promise<Program[]> {
  return db
    .select()
    .from(programs)
    .where(eq(programs.userId, userId))
    .orderBy(desc(programs.startsOn), desc(programs.id));
}

/** A program with its phases, their sessions and each session's exercises. */
export async function programTree(db: Database, program: Program, today: IsoDate) {
  const phaseRows = await db
    .select()
    .from(phases)
    .where(eq(phases.programId, program.id))
    .orderBy(asc(phases.position));
  const sessionRows = phaseRows.length
    ? await db
        .select()
        .from(sessions)
        .where(
          inArray(
            sessions.phaseId,
            phaseRows.map((phase) => phase.id),
          ),
        )
        .orderBy(asc(sessions.position))
    : [];
  const exerciseRows = sessionRows.length
    ? await db
        .select({
          prescription: sessionExercises,
          exercise: { id: exercises.id, name: exercises.name, modality: exercises.modality },
        })
        .from(sessionExercises)
        .innerJoin(exercises, eq(sessionExercises.exerciseId, exercises.id))
        .where(
          inArray(
            sessionExercises.sessionId,
            sessionRows.map((session) => session.id),
          ),
        )
        .orderBy(asc(sessionExercises.position))
    : [];

  return {
    ...program,
    currentPhaseId: currentPhase(phaseRows, today)?.id ?? null,
    phases: phaseRows.map((phase) => ({
      ...phase,
      sessions: sessionRows
        .filter((session) => session.phaseId === phase.id)
        .map((session) => ({
          ...session,
          exercises: exerciseRows
            .filter((row) => row.prescription.sessionId === session.id)
            .map((row) => ({ ...row.prescription, exercise: row.exercise })),
        })),
    })),
  };
}

export type ProgramTree = Awaited<ReturnType<typeof programTree>>;
export type SessionTree = ProgramTree["phases"][number]["sessions"][number];

export async function updateProgram(
  db: Database,
  userId: string,
  programId: number,
  changes: { name?: string; description?: string | null; status?: ProgramStatus },
): Promise<Program> {
  const [updated] = await db
    .update(programs)
    .set(changes)
    .where(and(eq(programs.id, programId), eq(programs.userId, userId)))
    .returning();

  return updated!;
}

/** Deletes the program; workouts done on it stay in the history. */
export async function deleteProgram(db: Database, userId: string, programId: number) {
  await db.delete(programs).where(and(eq(programs.id, programId), eq(programs.userId, userId)));
}

/** A session in one of the user's programs, with its phase and program; null otherwise. */
export async function ownSession(db: Database, userId: string, sessionId: number) {
  const [row] = await db
    .select({ session: sessions, phase: phases, program: programs })
    .from(sessions)
    .innerJoin(phases, eq(sessions.phaseId, phases.id))
    .innerJoin(programs, eq(phases.programId, programs.id))
    .where(and(eq(sessions.id, sessionId), eq(programs.userId, userId)));

  return row ?? null;
}

type Executor = Pick<Database, "select" | "insert">;

/**
 * Ids of exercises by name, case-insensitively, from the library and the user's own.
 * With `create`, names the library lacks become the user's own (the coach may name one);
 * without it, an unknown name is an error, since a program definition must name real ones.
 */
export async function resolveExerciseIds(
  db: Executor,
  userId: string,
  names: string[],
  { create = false } = {},
): Promise<Map<string, number>> {
  const library = await db
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(or(isNull(exercises.userId), eq(exercises.userId, userId)));
  const ids = new Map(library.map((row) => [row.name.toLowerCase(), row.id]));
  const missing = [
    ...new Map(
      names
        .map((name) => name.trim())
        .filter((name) => name && !ids.has(name.toLowerCase()))
        .map((name) => [name.toLowerCase(), name]),
    ).values(),
  ];

  if (missing.length > 0 && !create) {
    throw new Error(`Not in the exercise library: ${missing.join(", ")}`);
  }

  if (missing.length > 0) {
    const created = await db
      .insert(exercises)
      .values(missing.map((name) => ({ name, userId })))
      .returning({ id: exercises.id, name: exercises.name });

    for (const row of created) {
      ids.set(row.name.toLowerCase(), row.id);
    }
  }

  return ids;
}

function prescriptionRow(
  sessionId: number,
  position: number,
  exercise: ExerciseDefinition,
  ids: Map<string, number>,
) {
  return {
    sessionId,
    position,
    exerciseId: ids.get(exercise.exercise.trim().toLowerCase())!,
    targetSets: exercise.sets ?? null,
    targetReps: exercise.reps ?? null,
    targetWeightKg: exercise.weightKg ?? null,
    targetRpe: exercise.rpe ?? null,
    restSeconds: exercise.restSeconds ?? null,
    targetDurationSeconds: exercise.durationSeconds ?? null,
    targetDistanceMeters: exercise.distanceMeters ?? null,
    incrementKg: exercise.incrementKg ?? 2.5,
    superset: exercise.superset ?? null,
    notes: exercise.notes ?? null,
  };
}

/**
 * Store a program definition and its history for a user, in one transaction. Null if the
 * user already has a program from that definition, so loading twice changes nothing.
 * With `replace`, an existing one is swapped for the new definition, but only while no
 * workout has been logged on it: after that, edits go through the coach, so the history
 * keeps pointing at the sessions it was done in. A history entry goes to the session with
 * its label in the phase current on its date.
 */
export async function loadProgram(
  db: Database,
  userId: string,
  definition: ProgramDefinition,
  { replace = false }: { replace?: boolean } = {},
): Promise<Program | null | "has_workouts"> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: programs.id })
      .from(programs)
      .where(and(eq(programs.userId, userId), eq(programs.slug, definition.slug)));

    if (existing && !replace) {
      return null;
    }

    if (existing) {
      const [done] = await tx
        .select({ id: workouts.id })
        .from(workouts)
        .where(eq(workouts.programId, existing.id))
        .limit(1);

      if (done) {
        return "has_workouts";
      }

      await tx.delete(programs).where(eq(programs.id, existing.id));
    }

    const names = [
      ...definition.phases.flatMap((phase) =>
        phase.sessions.flatMap((session) => session.exercises.map((e) => e.exercise)),
      ),
      ...(definition.history ?? []).flatMap((entry) => entry.exercises.map((e) => e.exercise)),
    ];
    const ids = await resolveExerciseIds(tx, userId, names);
    const [program] = await tx
      .insert(programs)
      .values({
        userId,
        slug: definition.slug,
        name: definition.name,
        description: definition.description,
        goalType: definition.goalType,
        startsOn: definition.startsOn,
        endsOn: definition.endsOn ?? null,
      })
      .returning();
    const phaseIds: { startsOn: IsoDate; sessions: Map<string, number> }[] = [];

    for (const [phaseIndex, phase] of definition.phases.entries()) {
      const [phaseRow] = await tx
        .insert(phases)
        .values({
          programId: program!.id,
          position: phaseIndex + 1,
          name: phase.name,
          startsOn: phase.startsOn,
          focus: phase.focus ?? null,
        })
        .returning({ id: phases.id });
      const sessionIds = new Map<string, number>();

      for (const [sessionIndex, session] of phase.sessions.entries()) {
        const [sessionRow] = await tx
          .insert(sessions)
          .values({
            phaseId: phaseRow!.id,
            position: sessionIndex + 1,
            label: session.label,
            name: session.name,
            optional: session.optional ?? false,
            notes: session.notes ?? null,
          })
          .returning({ id: sessions.id });
        sessionIds.set(session.label, sessionRow!.id);

        if (session.exercises.length > 0) {
          await tx
            .insert(sessionExercises)
            .values(
              session.exercises.map((exercise, index) =>
                prescriptionRow(sessionRow!.id, index + 1, exercise, ids),
              ),
            );
        }
      }

      phaseIds.push({ startsOn: phase.startsOn, sessions: sessionIds });
    }

    for (const entry of definition.history ?? []) {
      const phase = currentPhase(phaseIds, entry.on)!;
      const session = definition.phases
        .flatMap((p) => p.sessions)
        .find((candidate) => candidate.label === entry.session);
      // Noon on the day: the time was not recorded, the date was.
      const at = new Date(`${entry.on}T12:00:00Z`);
      const [workout] = await tx
        .insert(workouts)
        .values({
          userId,
          programId: program!.id,
          sessionId: phase.sessions.get(entry.session) ?? null,
          label: entry.session,
          name: session?.name ?? entry.session,
          performedOn: entry.on,
          state: "completed",
          completedAt: at,
          notes: entry.notes ?? null,
        })
        .returning({ id: workouts.id });
      const rows = entry.exercises.flatMap((exercise) =>
        exercise.sets.map((set, index) => ({
          workoutId: workout!.id,
          exerciseId: ids.get(exercise.exercise.toLowerCase())!,
          setNumber: index + 1,
          reps: set.reps ?? null,
          weightKg: set.weightKg ?? null,
          durationSeconds: set.durationSeconds ?? null,
          loggedAt: at,
        })),
      );

      if (rows.length > 0) {
        await tx.insert(loggedSets).values(rows);
      }
    }

    return program!;
  });
}

/**
 * Replace a session's exercises, as accepting a coach's proposal does. A replace rather
 * than a diff, so accepting the same proposal twice leaves the same session. Workouts
 * already done keep their sets; only what comes next changes.
 */
export async function replaceSessionExercises(
  db: Database,
  userId: string,
  sessionId: number,
  planned: PlannedExercise[],
): Promise<number> {
  return db.transaction(async (tx) => {
    const ids = await resolveExerciseIds(
      tx,
      userId,
      planned.map((exercise) => exercise.exerciseName),
      { create: true },
    );

    await tx.delete(sessionExercises).where(eq(sessionExercises.sessionId, sessionId));

    if (planned.length > 0) {
      await tx.insert(sessionExercises).values(
        planned.map((exercise, index) =>
          prescriptionRow(
            sessionId,
            index + 1,
            {
              exercise: exercise.exerciseName,
              sets: exercise.sets,
              reps: exercise.reps,
              weightKg: exercise.weightKg,
              rpe: exercise.rpe,
              restSeconds: exercise.restSeconds,
              durationSeconds: exercise.durationSeconds,
              distanceMeters: exercise.distanceMeters,
              notes: exercise.notes,
            },
            ids,
          ),
        ),
      );
    }

    return planned.length;
  });
}
