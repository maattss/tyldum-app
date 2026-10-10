import type { LanguageModel } from "ai";
import { Hono } from "hono";
import {
  applyProposalInput,
  checkInInput,
  coachMessageInput,
  completeWorkoutInput,
  createProgramInput,
  exerciseInput,
  logSetInput,
  onboardingMessageInput,
  updateProgramInput,
  updateSetInput,
} from "../../../src/modules/training/contract.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json } from "../../http.js";
import { askCoach } from "./ai/coach.js";
import { describeProgram } from "./ai/context.js";
import { generateProgramPlan } from "./ai/generate.js";
import { onboardingReply } from "./ai/onboarding.js";
import { appendMessages, clearMessages, recentMessages } from "./repositories/chat.js";
import { recentCheckIns, saveCheckIn } from "./repositories/check-ins.js";
import { createExercise, exerciseLibraryNames, listExercises } from "./repositories/exercises.js";
import {
  activeProgram,
  createProgramFromPlan,
  currentWeek,
  deleteProgram,
  listPrograms,
  ownProgram,
  ownWeek,
  programTree,
  replaceWeekWorkouts,
  updateProgram,
} from "./repositories/programs.js";
import {
  completeWorkout,
  deleteSet,
  logSet,
  ownWorkout,
  updateSet,
  workoutDetail,
} from "./repositories/workouts.js";

type Dependencies = {
  database: () => Database;
  /** The model behind program generation and the coach; a fake in tests. */
  model: LanguageModel;
};

/** How many earlier messages the coach sees. */
const COACH_HISTORY = 20;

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
 *
 * Every row is reached through the signed-in user's programs, so another user's ids
 * answer 404, exactly as ids that do not exist.
 */
export function trainingRoutes({ database, model }: Dependencies) {
  return (
    new Hono<AppEnv>()
      .get("/programs", async (c) => {
        return c.json({ programs: await listPrograms(database(), c.get("userId")) });
      })

      // Make a program from the user's own words. One model call for one week; the rest
      // of the block is arithmetic, so this fits well inside the function's time limit.
      .post("/programs", json(createProgramInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { locale, ...input } = c.req.valid("json");
        const exerciseLibrary = await exerciseLibraryNames(db, userId);
        const plan = await withModel(() =>
          generateProgramPlan(model, { ...input, exerciseLibrary }, locale),
        );

        if (!plan.ok) {
          return c.json({ error: "ai_failed" }, 502);
        }

        const program = await createProgramFromPlan(db, userId, plan.value);

        return c.json({ program: await programTree(db, program) }, 201);
      })

      // The front page: the active program in full, or null before there is one.
      .get("/programs/active", async (c) => {
        const db = database();
        const program = await activeProgram(db, c.get("userId"));

        return c.json({ program: program ? await programTree(db, program) : null });
      })

      .get("/programs/:id", async (c) => {
        const db = database();
        const id = idFrom(c.req.param("id"));
        const program = id === null ? null : await ownProgram(db, c.get("userId"), id);

        if (program === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ program: await programTree(db, program) });
      })

      .patch("/programs/:id", json(updateProgramInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const id = idFrom(c.req.param("id"));

        if (id === null || (await ownProgram(db, userId, id)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const program = await updateProgram(db, userId, id, c.req.valid("json"));

        return c.json({ program });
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

        const set = await logSet(db, id, c.req.valid("json"));

        if (set === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ set }, 201);
      })

      .post("/workouts/:id/complete", json(completeWorkoutInput), async (c) => {
        const db = database();
        const id = idFrom(c.req.param("id"));

        if (id === null || (await ownWorkout(db, c.get("userId"), id)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ workout: await completeWorkout(db, id, c.req.valid("json")) });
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

      // This week's check-in, if any, and the ones before it.
      .get("/check-ins", async (c) => {
        const db = database();
        const userId = c.get("userId");
        const program = await activeProgram(db, userId);
        const week = program ? await currentWeek(db, program) : null;
        const history = await recentCheckIns(db, userId);

        return c.json({
          week: week && program ? { ...week, programName: program.name } : null,
          checkIn: week ? (history.find((entry) => entry.weekId === week.id) ?? null) : null,
          history,
        });
      })

      .post("/check-ins", json(checkInInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { weekId, ...input } = c.req.valid("json");
        let week: { id: number } | null;

        if (weekId === undefined) {
          const program = await activeProgram(db, userId);
          week = program ? await currentWeek(db, program) : null;
        } else {
          week = (await ownWeek(db, userId, weekId))?.week ?? null;
        }

        if (week === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ checkIn: await saveCheckIn(db, userId, week.id, input) });
      })

      .get("/coach", async (c) => {
        return c.json({ messages: await recentMessages(database(), c.get("userId")) });
      })

      // Talk to the coach about the active program. Nothing in the program changes until
      // the user accepts a proposal with PUT /coach/proposal.
      .post("/coach", json(coachMessageInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { message, locale } = c.req.valid("json");
        const program = await activeProgram(db, userId);

        if (program === null) {
          return c.json({ error: "no_program" }, 409);
        }

        const [tree, history, [latestCheckIn]] = await Promise.all([
          programTree(db, program),
          recentMessages(db, userId, COACH_HISTORY),
          recentCheckIns(db, userId, 1),
        ]);
        const answer = await withModel(() =>
          askCoach(
            model,
            message,
            {
              ...describeProgram(tree, latestCheckIn ?? null),
              conversation: history.map(({ role, content }) => ({ role, content })),
            },
            locale,
          ),
        );

        if (!answer.ok) {
          return c.json({ error: "ai_failed" }, 502);
        }

        const messages = await appendMessages(db, userId, program.id, [
          { role: "user", content: message },
          { role: "assistant", content: answer.value.reply },
        ]);
        // Only offer a proposal for a week the program has.
        const proposal = answer.value.proposal;
        const week = proposal
          ? tree.weeks.find((candidate) => candidate.weekNumber === proposal.weekNumber)
          : undefined;

        return c.json({
          messages,
          proposal: proposal && week ? { ...proposal, weekId: week.id } : null,
        });
      })

      .put("/coach/proposal", json(applyProposalInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const { weekId, workouts } = c.req.valid("json");

        if ((await ownWeek(db, userId, weekId)) === null) {
          return c.json({ error: "not_found" }, 404);
        }

        return c.json({ workouts: await replaceWeekWorkouts(db, userId, weekId, workouts) });
      })

      .delete("/coach", async (c) => {
        await clearMessages(database(), c.get("userId"));

        return c.body(null, 204);
      })

      // The conversation before the first program; nothing is stored until the user
      // accepts a preview and the page creates the program with POST /programs.
      .post("/onboarding", json(onboardingMessageInput), async (c) => {
        const { locale, ...input } = c.req.valid("json");
        const reply = await withModel(() => onboardingReply(model, input, locale));

        if (!reply.ok) {
          return c.json({ error: "ai_failed" }, 502);
        }

        return c.json(reply.value);
      })
  );
}
