import type { Locale } from "../../../src/lib/i18n/locale.js";
import type { LanguageModel } from "ai";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import {
  applyProposalInput,
  coachMessageInput,
  exerciseInput,
  finishWorkoutInput,
  logSetInput,
  memoryInput,
  startWorkoutInput,
  updateProgramInput,
  updateSetInput,
} from "../../../src/modules/training/contract.js";
import {
  type CoachEvent,
  type CoachMessage,
  type CoachProposal,
  encodeCoachEvent,
} from "../../../src/modules/training/coach-stream.js";
import { addDays, startOfIsoWeek, today } from "../../../src/modules/training/domain/dates.js";
import { trainingWeek } from "../../../src/modules/training/domain/week.js";
import { nextSession, trainedYesterday } from "../../../src/modules/training/domain/rotation.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json } from "../../http.js";
// The golf module's summary, so the coach can train for the golf too.
import { golfSummary } from "../golf/summary.js";
import { streamCoach } from "./ai/coach.js";
import {
  describeAhead,
  describeCoverage,
  describeDone,
  describeProgram,
  describeProgress,
  describeWorkout,
} from "./ai/context.js";
import { updateMemory } from "./ai/memory.js";
import { reviewWorkout } from "./ai/review.js";
import { exerciseAnimation } from "./repositories/animations.js";
import { appendMessages, clearMessages, recentMessages } from "./repositories/chat.js";
import { createExercise, listExercises } from "./repositories/exercises.js";
import { getMemory, replaceMemory, saveMemory } from "./repositories/memory.js";
import { clearReview, getReview, saveReview } from "./repositories/reviews.js";
import {
  currentProgram,
  deleteProgram,
  upcomingProgram,
  unknownExercises,
  listPrograms,
  ownProgram,
  ownSession,
  programTree,
  clearWorkoutExercises,
  replaceSessionExercises,
  replaceWorkoutExercises,
  updateProgram,
  type Program,
} from "./repositories/programs.js";
import {
  completedBetween,
  completedDatesSince,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  inProgressWorkout,
  lastCompletedWorkout,
  lastDoneBySession,
  listWorkouts,
  logSet,
  ownWorkout,
  recentWorkoutsWithSets,
  startWorkout,
  suggestedWeights,
  updateSet,
  trainingProgress,
  workoutDetail,
  workoutWithSets,
} from "./repositories/workouts.js";

type Dependencies = {
  database: () => Database;
  /** The model behind the coach; a fake in tests. */
  model: LanguageModel;
  /** Run work after the response has gone (Vercel's waitUntil); see `remember`. */
  defer: (task: () => Promise<void>) => void;
};

/** How many recent workouts the coach sees in full. */
const COACH_WORKOUTS = 10;

/** Enough workouts to cover the four weeks of PLANNED BUT NOT DONE at five a week. */
const COVERAGE_WORKOUTS = 25;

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
async function rotation(db: Database, userId: string, on: string, list?: Program[]) {
  const program = currentProgram(list ?? (await listPrograms(db, userId)), on);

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

/**
 * The coach's answer as lines of JSON (see coach-stream.ts), each sent as soon as it is
 * ready. A failure part way (the provider down, a timeout) ends it with an error line rather than a broken
 * stream, so the page can say so and offer the message back.
 */
function streamEvents(events: AsyncGenerator<CoachEvent>, defer: Dependencies["defer"]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await events.next();

        if (done) {
          controller.close();
        } else {
          controller.enqueue(encoder.encode(encodeCoachEvent(value)));
        }
      } catch (error) {
        console.error("Training AI call failed:", error);
        controller.enqueue(encoder.encode(encodeCoachEvent({ type: "error" })));
        controller.close();
      }
    },
    // The page went away (the sheet closed, the phone locked): the answer is still
    // written and saved, so it is there when the conversation opens again.
    cancel() {
      defer(async () => {
        try {
          while (!(await events.next()).done) {
            // Read to the end.
          }
        } catch (error) {
          console.error("Training AI call failed:", error);
        }
      });
    },
  });

  return new Response(body, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      // No buffering by a proxy on the way, or the reply would arrive all at once again.
      "x-accel-buffering": "no",
    },
  });
}

/** How long after a workout is finished the page waits for the coach's review of it. */
const REVIEW_WAIT_MS = 90_000;

/** How often a memory update starts again when another saved in between. */
const MEMORY_ATTEMPTS = 3;

/**
 * The training module's routes, mounted at /api/training behind the session check.
 * Another user's ids answer 404, exactly as ids that do not exist.
 */
export function trainingRoutes({ database, model, defer }: Dependencies) {
  /**
   * Fold something new into what the coach remembers, after the response, so neither
   * finishing a workout nor the coach's reply waits for a second model call. A failure
   * only means the memory misses this one; it is logged, not shown.
   */
  function remember(
    db: Database,
    userId: string,
    locale: Locale,
    event: () => Promise<string | null>,
  ) {
    defer(() => rememberNow(db, userId, locale, event));
  }

  async function rememberNow(
    db: Database,
    userId: string,
    locale: Locale,
    event: () => Promise<string | null>,
  ) {
    try {
      const what = await event();

      if (what === null) {
        return;
      }

      // Read, rewrite, and save only if nothing else saved meanwhile; else again from
      // the newer memory, so this event and the other both end up in it.
      for (let attempt = 1; attempt <= MEMORY_ATTEMPTS; attempt++) {
        const memory = (await getMemory(db, userId))?.content ?? null;
        const updated = await updateMemory(model, { memory, event: what, locale });

        if (await replaceMemory(db, userId, updated, memory)) {
          return;
        }
      }

      console.error(`The coach's memory kept changing; gave up after ${MEMORY_ATTEMPTS} tries.`);
    } catch (error) {
      console.error("Updating the coach's memory failed:", error);
    }
  }

  /**
   * The coach's look at a workout just finished, for the next session: what the
   * progression rule cannot see (RPE, notes, how it went, what hurts, time) may hold a
   * weight, lighten the day or swap an exercise. Kept for the next session's page and
   * said in the conversation. After the memory is rewritten, so it reads the newest. A
   * failure only means no review this time; it is logged, not shown.
   */
  async function reviewNow(db: Database, userId: string, locale: Locale, workoutId: number) {
    try {
      const done = await workoutWithSets(db, userId, workoutId);

      if (done === null || done.state !== "completed") {
        return;
      }

      const current = await rotation(db, userId, done.performedOn);
      const next = current?.next;

      if (!current?.phase || !next) {
        return;
      }

      const [recent, library, golf, memory, progress, weights] = await Promise.all([
        recentWorkoutsWithSets(db, userId, COVERAGE_WORKOUTS),
        listExercises(db, userId),
        golfSummary(db, userId),
        getMemory(db, userId),
        trainingProgress(db, userId, done.performedOn),
        suggestedWeights(db, userId, current.phase, next.exercises, done.performedOn),
      ]);
      const review = await reviewWorkout(
        model,
        {
          ...describeProgram(current.tree, next, recent.slice(-COACH_WORKOUTS)),
          library: library.map((exercise) => exercise.name),
          golf,
          memory: memory?.content ?? null,
          progress: describeProgress(progress),
          ahead: describeAhead(next, weights),
          coverage: describeCoverage(current.phase.sessions, recent, done.performedOn),
        },
        locale,
      );
      // A change naming an exercise the library does not have is left out, as in the chat.
      const unknown = review.exercises
        ? unknownExercises(
            review.exercises.map((exercise) => exercise.exerciseName),
            library,
          )
        : [];
      const note =
        unknown.length === 0
          ? review.note
          : `${review.note}\n\n${UNKNOWN_EXERCISES[locale](unknown.join(", "))}`;

      // Only the latest workout's: one finished meanwhile has a review of its own coming.
      if ((await lastCompletedWorkout(db, userId))?.id !== workoutId) {
        return;
      }

      await saveReview(db, userId, {
        workoutId,
        sessionId: next.id,
        note,
        exercises: unknown.length === 0 ? (review.exercises ?? null) : null,
      });
      await appendMessages(db, userId, current.program.id, [{ role: "assistant", content: note }]);
    } catch (error) {
      console.error("Reviewing the workout failed:", error);
    }
  }

  return (
    new Hono<AppEnv>()
      // The front page: what to train next, and how the week is going.
      .get("/today", day, async (c) => {
        const db = database();
        const userId = c.get("userId");
        const on = c.req.valid("query").on ?? today();
        // The program and the week at once; the rotation needs the program list first.
        const [list, inProgress, last, thisWeek, recent, review] = await Promise.all([
          listPrograms(db, userId),
          inProgressWorkout(db, userId),
          lastCompletedWorkout(db, userId),
          completedBetween(db, userId, startOfIsoWeek(on), on),
          // A year back is more streak than anyone needs to see counted.
          completedDatesSince(db, userId, addDays(startOfIsoWeek(on), -364)),
          getReview(db, userId),
        ]);
        const week = trainingWeek(recent, on);
        const current = await rotation(db, userId, on, list);
        const upcoming = upcomingProgram(list, current?.program ?? null, on);
        const yesterday = trainedYesterday(last, on);
        // The next session's weights as the logger will suggest them, not the program's
        // starting ones.
        const [weights, lastDone] = await Promise.all([
          current?.phase && current.next
            ? suggestedWeights(db, userId, current.phase, current.next.exercises, on)
            : ({} as Record<number, number | null>),
          // When each session was last done, so one left for weeks (the run) shows.
          lastDoneBySession(
            db,
            userId,
            current?.phase?.sessions.map((session) => session.id) ?? [],
          ),
        ]);

        return c.json({
          on,
          program: current ? { ...current.program, phases: current.tree.phases } : null,
          phase: current?.phase ?? null,
          nextSessionId: current?.next?.id ?? null,
          suggestedWeights: weights,
          lastDone,
          inProgress,
          thisWeek,
          // The days trained this week and the weeks in a row at the aim, for home.
          weekDays: week.days,
          streakWeeks: week.streakWeeks,
          yesterday: yesterday ? { label: yesterday.label, name: yesterday.name } : null,
          upcoming: upcoming ? { name: upcoming.name, startsOn: upcoming.startsOn } : null,
          // The coach is still looking at a workout just finished (it takes some seconds,
          // after the response); the page asks again until the review is there.
          reviewing:
            review === null &&
            inProgress === null &&
            last?.completedAt != null &&
            Date.now() - last.completedAt.getTime() < REVIEW_WAIT_MS,
          // The coach's look at the last workout, while it is for the session up next.
          review:
            review && current?.next?.id === review.sessionId && inProgress === null
              ? {
                  note: review.note,
                  proposal: review.exercises
                    ? ({
                        summary: review.note,
                        sessionLabel: current.next.label,
                        sessionName: current.next.name,
                        sessionId: current.next.id,
                        exercises: review.exercises,
                        workoutId: null,
                        ahead: true,
                      } satisfies CoachProposal)
                    : null,
                }
              : null,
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

        const set = await logSet(db, c.get("userId"), id, c.req.valid("json"));

        if (set === null) {
          return c.json({ error: "unknown_exercise" }, 422);
        }

        return c.json({ set }, 201);
      })

      .post("/workouts/:id/finish", json(finishWorkoutInput), async (c) => {
        const db = database();
        const id = idFrom(c.req.param("id"));

        const before = id === null ? null : await ownWorkout(db, c.get("userId"), id);

        if (id === null || before === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const input = c.req.valid("json");

        // Sent twice (a retry on a bad connection): done already, so the memory and the
        // review are not run, and said in the chat, a second time.
        if (before.state === input.state && input.state !== "in_progress") {
          return c.json({ workout: before });
        }

        const workout = await finishWorkout(db, c.get("userId"), id, input);

        // Another workout is already in progress; finish or delete that one first.
        if (workout === null) {
          return c.json({ error: "another_in_progress" }, 409);
        }

        // A review of an earlier workout is out of date once another is done, and a
        // workout opened again will be looked at when it is finished again.
        if (workout.state !== "skipped") {
          await clearReview(db, c.get("userId"));
        }

        // A workout done (or skipped) is something the coach should remember, and one
        // done is looked at for the next session, after the memory has it.
        if (workout.state !== "in_progress") {
          const userId = c.get("userId");
          const locale = input.locale ?? "en";

          defer(async () => {
            await rememberNow(db, userId, locale, async () => {
              const done = await workoutWithSets(db, userId, id);

              return done && `A workout was ${done.state}:\n${describeDone(done)}`;
            });

            if (workout.state === "completed") {
              await reviewNow(db, userId, locale, id);
            }
          });
        }

        return c.json({ workout });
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

      // How an exercise is done, from our own copy (see exercise-guide.ts). An id names one
      // animation for good, so the phone may keep it.
      .get("/animations/:sourceId", async (c) => {
        const gif = await exerciseAnimation(database(), c.req.param("sourceId"));

        if (gif === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.body(gif as Uint8Array<ArrayBuffer>, 200, {
          "Content-Type": "image/gif",
          "Cache-Control": "private, max-age=31536000, immutable",
        });
      })

      .post("/exercises", json(exerciseInput), async (c) => {
        const exercise = await createExercise(database(), c.get("userId"), c.req.valid("json"));

        if (exercise === null) {
          return c.json({ error: "exists" }, 409);
        }

        return c.json({ exercise }, 201);
      })

      // How each lift and each kind of run has gone over the last weeks.
      .get("/progress", day, async (c) => {
        const on = c.req.valid("query").on ?? today();

        return c.json(await trainingProgress(database(), c.get("userId"), on));
      })

      .get("/coach", async (c) => {
        return c.json({ messages: await recentMessages(database(), c.get("userId")) });
      })

      // Talk to the coach about the current program. Nothing changes until the user
      // accepts a proposal with PUT /coach/proposal.
      .post("/coach", day, json(coachMessageInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { message, locale, workoutId, sessionId } = c.req.valid("json");
        const on = c.req.valid("query").on ?? today();
        const current = await rotation(db, userId, on);

        if (current === null) {
          return c.json({ error: "no_program" }, 409);
        }

        // The session about to be done, if asked about before it: one of the current phase's.
        const ahead = current.phase?.sessions.find((session) => session.id === sessionId);
        const [history, recent, library, golf, open, memory, progress, weights] = await Promise.all(
          [
            recentMessages(db, userId, COACH_HISTORY),
            recentWorkoutsWithSets(db, userId, COVERAGE_WORKOUTS),
            listExercises(db, userId),
            golfSummary(db, userId),
            workoutId === undefined ? null : workoutDetail(db, userId, workoutId),
            getMemory(db, userId),
            trainingProgress(db, userId, on),
            ahead && current.phase
              ? suggestedWeights(db, userId, current.phase, ahead.exercises, on)
              : {},
          ],
        );
        // Only a workout still going: a finished one is history, and the coach sees it there.
        const workout = open?.state === "in_progress" ? open : null;
        const answer = streamCoach(
          model,
          message,
          {
            ...describeProgram(current.tree, current.next, recent.slice(-COACH_WORKOUTS)),
            library: library.map((exercise) => exercise.name),
            golf,
            workout: workout ? describeWorkout(workout) : undefined,
            memory: memory?.content ?? null,
            progress: describeProgress(progress),
            ahead: ahead && !workout ? describeAhead(ahead, weights) : undefined,
            coverage: current.phase
              ? describeCoverage(current.phase.sessions, recent, on)
              : undefined,
            conversation: history.map(({ role, content }) => ({ role, content })),
          },
          locale,
        );

        const sessions = current.phase?.sessions ?? [];
        const programId = current.program.id;

        /** The reply as it is written, then what was saved; or an error, saving nothing. */
        async function* events(): AsyncGenerator<CoachEvent> {
          let step = await answer.next();

          while (!step.done) {
            yield { type: "text", text: step.value };
            step = await answer.next();
          }

          // Only offer a proposal for a session the current phase has, with exercises from
          // the library; one naming something else is left out, and the reply says why.
          const { proposal } = step.value;
          const unknown = proposal
            ? unknownExercises(
                proposal.exercises.map((exercise) => exercise.exerciseName),
                library,
              )
            : [];
          const session =
            proposal && unknown.length === 0
              ? sessions.find((candidate) => candidate.label === proposal.sessionLabel)
              : undefined;
          const reply =
            unknown.length === 0
              ? step.value.reply
              : `${step.value.reply}\n\n${UNKNOWN_EXERCISES[locale](unknown.join(", "))}`;
          const messages = await appendMessages(db, userId, programId, [
            { role: "user", content: message },
            { role: "assistant", content: reply },
          ]);

          // What was said may be worth keeping: a sore knee, a goal, a dislike.
          remember(db, userId, locale, async () =>
            [
              `The user wrote to the coach${workout ? " during a workout" : ""}: "${message}"`,
              `The coach answered: "${reply}"`,
            ].join("\n"),
          );

          yield {
            type: "done",
            messages: messages.map((saved): CoachMessage => ({
              ...saved,
              createdAt: saved.createdAt.toISOString(),
            })),
            proposal:
              proposal && session
                ? {
                    ...proposal,
                    sessionId: session.id,
                    sessionName: session.name,
                    // The open workout, when the proposal is for its session: then it can
                    // change today only.
                    workoutId: workout?.sessionId === session.id ? workout.id : null,
                    // The session asked about before starting it: it can start with the change.
                    ahead: !workout && ahead?.id === session.id,
                  }
                : null,
          };
        }

        return streamEvents(events(), defer);
      })

      .put("/coach/proposal", json(applyProposalInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { sessionId, exercises, scope, workoutId } = c.req.valid("json");
        const workout = workoutId === undefined ? null : await ownWorkout(db, userId, workoutId);

        if (
          (await ownSession(db, userId, sessionId)) === null ||
          (workoutId !== undefined && workout === null)
        ) {
          return c.json({ error: "not_found" }, 404);
        }

        if (
          workout !== null &&
          (workout.state !== "in_progress" || workout.sessionId !== sessionId)
        ) {
          return c.json({ error: "not_open" }, 409);
        }

        const unknown = unknownExercises(
          exercises.map((exercise) => exercise.exerciseName),
          await listExercises(db, userId),
        );

        if (unknown.length > 0) {
          return c.json({ error: "unknown_exercises", names: unknown }, 422);
        }

        if (scope === "today") {
          // The coach's review for this session is used.
          await clearReview(db, userId, sessionId);

          return c.json({
            exercises: await replaceWorkoutExercises(db, userId, workout!, exercises),
          });
        }

        const count = await replaceSessionExercises(db, userId, sessionId, exercises);

        // The coach's review for this session is used.
        await clearReview(db, userId, sessionId);

        // A change for today made earlier would hide this one from the open workout.
        if (workout !== null) {
          await clearWorkoutExercises(db, workout.id);
        }

        return c.json({ exercises: count });
      })

      // What the coach remembers, to read and correct.
      .get("/coach/memory", async (c) => {
        return c.json({ memory: await getMemory(database(), c.get("userId")) });
      })

      .put("/coach/memory", json(memoryInput), async (c) => {
        return c.json({
          memory: await saveMemory(database(), c.get("userId"), c.req.valid("json").content),
        });
      })

      // The coach's review put aside: the next session goes as the program has it.
      .delete("/coach/review", async (c) => {
        await clearReview(database(), c.get("userId"));

        return c.body(null, 204);
      })

      // The conversation only: what the coach remembers stays.
      .delete("/coach", async (c) => {
        await clearMessages(database(), c.get("userId"));

        return c.body(null, 204);
      })
  );
}
