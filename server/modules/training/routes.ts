import type { Locale } from "../../../src/lib/i18n/locale.js";
import type { LanguageModel } from "ai";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import {
  applyProposalInput,
  checkInInput,
  coachMessageInput,
  exerciseInput,
  finishWorkoutInput,
  logSetInput,
  startWorkoutInput,
  updateProgramInput,
  updateSetInput,
} from "../../../src/modules/training/contract.js";
import { startOfIsoWeek, today } from "../../../src/modules/training/domain/dates.js";
import { nextSession, trainedYesterday } from "../../../src/modules/training/domain/rotation.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json } from "../../http.js";
import { askCoach } from "./ai/coach.js";
import { describeProgram } from "./ai/context.js";
import { appendMessages, clearMessages, recentMessages } from "./repositories/chat.js";
import { checkInForWeek, recentCheckIns, saveCheckIn } from "./repositories/check-ins.js";
import { createExercise, listExercises } from "./repositories/exercises.js";
import {
  currentProgram,
  deleteProgram,
  unknownExercises,
  listPrograms,
  ownProgram,
  ownSession,
  programTree,
  replaceSessionExercises,
  updateProgram,
  type Program,
} from "./repositories/programs.js";
import {
  completedBetween,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  inProgressWorkout,
  lastCompletedWorkout,
  listWorkouts,
  logSet,
  ownWorkout,
  recentWorkoutsWithSets,
  startWorkout,
  suggestedWeights,
  updateSet,
  workoutDetail,
} from "./repositories/workouts.js";

type Dependencies = {
  database: () => Database;
  /** The model behind the coach; a fake in tests. */
  model: LanguageModel;
};

/** How many earlier messages the coach sees. */
const COACH_HISTORY = 20;

/** Added to a reply whose proposal named exercises the library does not have. */
const UNKNOWN_EXERCISES: Record<Locale, (names: string) => string> = {
  en: (names) =>
    `I left the change out: ${names} is not in the exercise library. Add it under Exercises, or ask me again.`,
  no: (names) =>
    `Jeg lot endringen ligge: ${names} finnes ikke i øvelsesbiblioteket. Legg den til under Øvelser, eller spør meg igjen.`,
};

/**
 * The user's own calendar day, sent by the page: the server's clock is UTC, and a
 * session started at 00:30 in Norway belongs to the new day, not the old one.
 */
const onQuery = z.object({ on: z.iso.date().optional() });
const day = zValidator("query", onQuery);

/** The current program, its phase and what comes next, as of a day. */
async function rotation(db: Database, userId: string, on: string) {
  const program = await currentProgram(db, userId, on);

  if (program === null) {
    return null;
  }

  const tree = await programTree(db, program, on);
  const phase = tree.phases.find((candidate) => candidate.id === tree.currentPhaseId);
  const required = phase?.sessions.filter((session) => !session.optional) ?? [];
  const lastRequired = await lastCompletedWorkout(
    db,
    userId,
    required.map((session) => session.id),
  );
  const next = nextSession(phase?.sessions ?? [], lastRequired?.sessionId ?? null);

  return { program, tree, phase, next };
}

async function upcomingProgram(db: Database, userId: string, current: Program | null, on: string) {
  const programs = await listPrograms(db, userId);

  return (
    programs
      .filter(
        (program) =>
          program.status !== "archived" && program.startsOn > on && program.id !== current?.id,
      )
      .sort((a, b) => a.startsOn.localeCompare(b.startsOn))[0] ?? null
  );
}

/**
 * Run a model call, answering 502 if it fails: the provider being down or a reply that
 * does not fit the schema is not the user's fault, and the page can offer to try again.
 */
async function withModel<T>(
  call: () => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    console.error("Training AI call failed:", error);

    return { ok: false };
  }
}

/**
 * The training module's routes, mounted at /api/training behind the session check.
 * Another user's ids answer 404, exactly as ids that do not exist.
 */
export function trainingRoutes({ database, model }: Dependencies) {
  return (
    new Hono<AppEnv>()
      // The front page: what to train next, and how the week is going.
      .get("/today", day, async (c) => {
        const db = database();
        const userId = c.get("userId");
        const on = c.req.valid("query").on ?? today();
        const current = await rotation(db, userId, on);
        const [inProgress, last, thisWeek, upcoming] = await Promise.all([
          inProgressWorkout(db, userId),
          lastCompletedWorkout(db, userId),
          completedBetween(db, userId, startOfIsoWeek(on), on),
          upcomingProgram(db, userId, current?.program ?? null, on),
        ]);
        const yesterday = trainedYesterday(last, on);
        // The next session's weights as the logger will suggest them, not the program's
        // starting ones.
        const weights =
          current?.phase && current.next
            ? await suggestedWeights(db, userId, current.phase, current.next.exercises, on)
            : {};

        return c.json({
          on,
          program: current ? { ...current.program, phases: current.tree.phases } : null,
          phase: current?.phase ?? null,
          nextSessionId: current?.next?.id ?? null,
          suggestedWeights: weights,
          inProgress,
          thisWeek,
          yesterday: yesterday ? { label: yesterday.label, name: yesterday.name } : null,
          upcoming: upcoming ? { name: upcoming.name, startsOn: upcoming.startsOn } : null,
        });
      })

      .get("/programs", async (c) => {
        return c.json({ programs: await listPrograms(database(), c.get("userId")) });
      })

      .get("/programs/:id", day, async (c) => {
        const db = database();
        const id = idFrom(c.req.param("id"));
        const program = id === null ? null : await ownProgram(db, c.get("userId"), id);

        if (program === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const on = c.req.valid("query").on ?? today();

        return c.json({ program: await programTree(db, program, on) });
      })

      .patch("/programs/:id", json(updateProgramInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const id = idFrom(c.req.param("id"));

        if (id === null || (await ownProgram(db, userId, id)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ program: await updateProgram(db, userId, id, c.req.valid("json")) });
      })

      .delete("/programs/:id", async (c) => {
        const db = database();
        const userId = c.get("userId");
        const id = idFrom(c.req.param("id"));

        if (id === null || (await ownProgram(db, userId, id)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        await deleteProgram(db, userId, id);

        return c.body(null, 204);
      })

      // Start a session, or carry on with the workout already started.
      .post("/workouts", json(startWorkoutInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { sessionId, performedOn } = c.req.valid("json");
        const owned = await ownSession(db, userId, sessionId);

        if (owned === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const workout = await startWorkout(
          db,
          userId,
          owned.session,
          owned.program.id,
          performedOn ?? today(),
        );

        return c.json({ workout }, 201);
      })

      .get("/workouts", async (c) => {
        return c.json({ workouts: await listWorkouts(database(), c.get("userId")) });
      })

      .get("/workouts/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const workout = id === null ? null : await workoutDetail(database(), c.get("userId"), id);

        if (workout === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ workout });
      })

      .post("/workouts/:id/sets", json(logSetInput), async (c) => {
        const db = database();
        const id = idFrom(c.req.param("id"));

        if (id === null || (await ownWorkout(db, c.get("userId"), id)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ set: await logSet(db, id, c.req.valid("json")) }, 201);
      })

      .post("/workouts/:id/finish", json(finishWorkoutInput), async (c) => {
        const db = database();
        const id = idFrom(c.req.param("id"));

        if (id === null || (await ownWorkout(db, c.get("userId"), id)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const workout = await finishWorkout(db, c.get("userId"), id, c.req.valid("json"));

        // Another workout is already in progress; finish or delete that one first.
        return workout === null
          ? c.json({ error: "another_in_progress" }, 409)
          : c.json({ workout });
      })

      .delete("/workouts/:id", async (c) => {
        const db = database();
        const id = idFrom(c.req.param("id"));

        if (id === null || (await ownWorkout(db, c.get("userId"), id)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        await deleteWorkout(db, id);

        return c.body(null, 204);
      })

      .patch("/sets/:id", json(updateSetInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const set =
          id === null
            ? null
            : await updateSet(database(), c.get("userId"), id, c.req.valid("json"));

        if (set === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ set });
      })

      .delete("/sets/:id", async (c) => {
        const id = idFrom(c.req.param("id"));

        if (id === null || !(await deleteSet(database(), c.get("userId"), id))) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.body(null, 204);
      })

      .get("/exercises", async (c) => {
        return c.json({ exercises: await listExercises(database(), c.get("userId")) });
      })

      .post("/exercises", json(exerciseInput), async (c) => {
        const exercise = await createExercise(database(), c.get("userId"), c.req.valid("json"));

        if (exercise === null) {
          return c.json({ error: "exists" }, 409);
        }

        return c.json({ exercise }, 201);
      })

      // This calendar week's check-in, if any.
      .get("/check-ins", day, async (c) => {
        const on = c.req.valid("query").on ?? today();
        const weekStart = startOfIsoWeek(on);

        return c.json({
          weekStart,
          checkIn: await checkInForWeek(database(), c.get("userId"), weekStart),
        });
      })

      .post("/check-ins", day, json(checkInInput), async (c) => {
        const on = c.req.valid("query").on ?? today();
        const checkIn = await saveCheckIn(
          database(),
          c.get("userId"),
          startOfIsoWeek(on),
          c.req.valid("json"),
        );

        return c.json({ checkIn });
      })

      .get("/coach", async (c) => {
        return c.json({ messages: await recentMessages(database(), c.get("userId")) });
      })

      // Talk to the coach about the current program. Nothing changes until the user
      // accepts a proposal with PUT /coach/proposal.
      .post("/coach", day, json(coachMessageInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { message, locale } = c.req.valid("json");
        const on = c.req.valid("query").on ?? today();
        const current = await rotation(db, userId, on);

        if (current === null) {
          return c.json({ error: "no_program" }, 409);
        }

        const [history, recent, [latestCheckIn], library] = await Promise.all([
          recentMessages(db, userId, COACH_HISTORY),
          recentWorkoutsWithSets(db, userId),
          recentCheckIns(db, userId, 1),
          listExercises(db, userId),
        ]);
        const answer = await withModel(() =>
          askCoach(
            model,
            message,
            {
              ...describeProgram(current.tree, current.next, recent, latestCheckIn ?? null),
              library: library.map((exercise) => exercise.name),
              conversation: history.map(({ role, content }) => ({ role, content })),
            },
            locale,
          ),
        );

        if (!answer.ok) {
          return c.json({ error: "ai_failed" }, 502);
        }

        // Only offer a proposal for a session the current phase has, with exercises from
        // the library; one naming something else is left out, and the reply says why.
        const proposal = answer.value.proposal;
        const unknown = proposal
          ? unknownExercises(
              proposal.exercises.map((exercise) => exercise.exerciseName),
              library,
            )
          : [];
        const session =
          proposal && unknown.length === 0
            ? current.phase?.sessions.find((candidate) => candidate.label === proposal.sessionLabel)
            : undefined;
        const reply =
          unknown.length === 0
            ? answer.value.reply
            : `${answer.value.reply}\n\n${UNKNOWN_EXERCISES[locale](unknown.join(", "))}`;
        const messages = await appendMessages(db, userId, current.program.id, [
          { role: "user", content: message },
          { role: "assistant", content: reply },
        ]);

        return c.json({
          messages,
          proposal:
            proposal && session
              ? { ...proposal, sessionId: session.id, sessionName: session.name }
              : null,
        });
      })

      .put("/coach/proposal", json(applyProposalInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { sessionId, exercises } = c.req.valid("json");

        if ((await ownSession(db, userId, sessionId)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const unknown = unknownExercises(
          exercises.map((exercise) => exercise.exerciseName),
          await listExercises(db, userId),
        );

        if (unknown.length > 0) {
          return c.json({ error: "unknown_exercises", names: unknown }, 422);
        }

        return c.json({
          exercises: await replaceSessionExercises(db, userId, sessionId, exercises),
        });
      })

      .delete("/coach", async (c) => {
        await clearMessages(database(), c.get("userId"));

        return c.body(null, 204);
      })
  );
}
