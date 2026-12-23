import { MockLanguageModelV4 } from "ai/test";
import { readCoachEvents } from "../../../src/modules/training/coach-stream.js";
import { beforeAll, beforeEach, describe, expect, test } from "vite-plus/test";
import { season2026 } from "../../../src/modules/training/programs/season-2026.js";
import { winter2026 } from "../../../src/modules/training/programs/winter-2026.js";
import { winter2027 } from "../../../src/modules/training/programs/winter-2027.js";
import { testApp } from "../../test/app.js";
import type { Database } from "../../db/database.js";
import { createTestDatabase, ensureTestUser } from "../../test/database.js";
import { loadProgram } from "./repositories/programs.js";
import { getReview } from "./repositories/reviews.js";

/** The model's replies, in order; an Error is thrown instead, as an outage would be. */
let replies: (object | Error)[] = [];
let prompts: string[] = [];

/** The next reply, with the prompt it answers noted. */
function nextReply(prompt: unknown): object {
  prompts.push(JSON.stringify(prompt));
  const reply = replies.shift();

  if (reply === undefined) {
    throw new Error("The test gave the model nothing to say");
  }

  if (reply instanceof Error) {
    throw reply;
  }

  return reply;
}

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

const model = new MockLanguageModelV4({
  // The coach streams: its reply as text, a word at a time, and a proposal as a call to
  // the "propose" tool.
  doStream: async (options) => {
    const { reply, proposal } = nextReply(options.prompt) as { reply: string; proposal?: object };

    return {
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "stream-start", warnings: [] });
          controller.enqueue({ type: "text-start", id: "t" });

          for (const word of reply.match(/\S+\s*/g) ?? []) {
            controller.enqueue({ type: "text-delta", id: "t", delta: word });
          }

          controller.enqueue({ type: "text-end", id: "t" });

          if (proposal) {
            controller.enqueue({
              type: "tool-call",
              toolCallId: crypto.randomUUID(),
              toolName: "propose",
              input: JSON.stringify(proposal),
            });
          }

          controller.enqueue({
            type: "finish",
            finishReason: { unified: proposal ? "tool-calls" : "stop", raw: undefined },
            usage,
          });
          controller.close();
        },
      }),
    };
  },
  doGenerate: async (options) => {
    const reply = nextReply(options.prompt);

    return {
      // generateStructured asks for its answer as a call to the "respond" tool.
      content: [
        {
          type: "tool-call",
          toolCallId: crypto.randomUUID(),
          toolName: "respond",
          input: JSON.stringify(reply),
        },
      ],
      finishReason: { unified: "tool-calls", raw: undefined },
      usage,
      warnings: [],
    };
  },
});

let db: Database;
let app: ReturnType<typeof testApp>;

beforeAll(async () => {
  db = await createTestDatabase();
  app = testApp(db, { trainingModel: model });
});

beforeEach(() => {
  replies = [];
  prompts = [];
});

const newUser = async () => {
  const id = `user_${crypto.randomUUID()}`;

  await ensureTestUser(db, id);

  return id;
};

function call(user: string | null, method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (user !== null) {
    headers["x-test-user"] = user;
  }

  return app.request(`/api/training${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/**
 * A response's JSON body; for the coach's streamed answer, what it ends with ("done" or
 * "error") and the reply as streamed (`streamed`).
 */
async function read<T = any>(response: Response | Promise<Response>): Promise<T> {
  const resolved = await response;

  if (!resolved.headers.get("content-type")?.startsWith("application/x-ndjson")) {
    return resolved.json() as Promise<T>;
  }

  let streamed = "";
  let end: object = {};

  for await (const event of readCoachEvents(resolved.body!)) {
    if (event.type === "text") {
      streamed += event.text;
    } else {
      end = event;
    }
  }

  return { ...end, streamed } as T;
}

/** A user with the season program and its log, as Mats has it. */
async function withSeason() {
  const user = await newUser();
  await loadProgram(db, user, season2026);
  return user;
}

const today = (user: string, on: string) => read(call(user, "GET", `/today?on=${on}`));

/** Start the next session on a day and return the workout detail. */
async function startNext(user: string, on: string) {
  const { nextSessionId } = await today(user, on);
  const { workout } = await read(
    call(user, "POST", "/workouts", { sessionId: nextSessionId, performedOn: on }),
  );

  return (await read(call(user, "GET", `/workouts/${workout.id}`))).workout;
}

const byName = (detail: any, name: string) =>
  detail.exercises.find((entry: any) => entry.exercise.name === name);

describe("authentication", () => {
  test("every training route refuses a request without a signed-in user", async () => {
    for (const [method, path] of [
      ["GET", "/today"],
      ["GET", "/programs"],
      ["POST", "/workouts"],
      ["GET", "/workouts/1"],
      ["GET", "/exercises"],
      ["POST", "/coach"],
    ] as const) {
      const response = await call(null, method, path, method === "GET" ? undefined : {});

      expect(response.status, `${method} ${path}`).toBe(401);
    }
  });
});

describe("loading a program", () => {
  test("stores the season program with its sessions and its log", async () => {
    const user = await withSeason();
    const { programs } = await read(call(user, "GET", "/programs"));
    const { program } = await read(call(user, "GET", `/programs/${programs[0].id}?on=2026-10-10`));

    expect(program.phases).toHaveLength(1);
    expect(program.phases[0].sessions.map((s: any) => [s.label, s.optional])).toEqual([
      ["A", false],
      ["B", false],
      ["C", true],
      ["K", true],
    ]);
    expect((await read(call(user, "GET", "/workouts"))).workouts).toHaveLength(8);
  });

  test("twice changes nothing, and an unknown exercise is refused", async () => {
    const user = await withSeason();

    expect(await loadProgram(db, user, season2026)).toBeNull();
    await expect(
      loadProgram(db, user, {
        ...season2026,
        slug: "typo",
        phases: [
          {
            ...season2026.phases[0]!,
            sessions: [{ label: "A", name: "A", exercises: [{ exercise: "Squatt" }] }],
          },
        ],
        history: [],
      }),
    ).rejects.toThrow("Not in the exercise library: Squatt");
  });
});

describe("replacing a program", () => {
  test("swaps in an edited definition while nothing is logged on it, and not after", async () => {
    const user = await newUser();
    await loadProgram(db, user, winter2026);

    const edited = { ...winter2026, name: "Vinter, endret" };
    const replaced = await loadProgram(db, user, edited, { replace: true });

    expect(replaced).toMatchObject({ name: "Vinter, endret" });
    expect((await read(call(user, "GET", "/programs"))).programs).toHaveLength(1);

    await startNext(user, "2026-10-21");

    expect(await loadProgram(db, user, winter2026, { replace: true })).toBe("has_workouts");
  });
});

describe("the winter 2027 program", () => {
  test("loaded over the winter program, takes over after Christmas and carries December's squat", async () => {
    const user = await newUser();
    await loadProgram(db, user, winter2026);
    const squat = await startNext(user, "2026-12-07");

    await call(user, "POST", `/workouts/${squat.id}/sets`, {
      exerciseId: byName(squat, "Back Squat").exercise.id,
      setNumber: 1,
      reps: 5,
      weightKg: 90,
    });
    await call(user, "POST", `/workouts/${squat.id}/finish`, {});

    expect(await loadProgram(db, user, winter2027)).toMatchObject({
      slug: "winter-2027",
    });
    expect((await today(user, "2026-12-27")).phase.name).toBe("Lett uke (jul)");

    const first = await today(user, "2026-12-28");
    const next = first.phase.sessions.find((s: any) => s.id === first.nextSessionId);

    expect(first.phase.name).toBe("Muskel og kondis 1");
    expect(next.label).toBe("A");

    const a = await startNext(user, "2026-12-28");

    expect(byName(a, "Back Squat").suggestion).toMatchObject({
      weightKg: 90,
      reason: "carried",
    });
    expect((await today(user, "2027-02-15")).phase.name).toBe("Muskel og kondis 2");
  });
});

describe("the rotation", () => {
  test("after B on 6 October, A is next, with two sessions done that week", async () => {
    const user = await withSeason();
    const summary = await today(user, "2026-10-10");
    const next = summary.phase.sessions.find((s: any) => s.id === summary.nextSessionId);

    expect(next.label).toBe("A");
    expect(summary.thisWeek).toBe(2);
    expect(summary.yesterday).toBeNull();
  });

  test("warns the day after a session, and moves on to B after A", async () => {
    const user = await withSeason();
    const workout = await startNext(user, "2026-10-12");

    await call(user, "POST", `/workouts/${workout.id}/finish`, { state: "completed" });

    const summary = await today(user, "2026-10-13");
    const next = summary.phase.sessions.find((s: any) => s.id === summary.nextSessionId);

    expect(next.label).toBe("B");
    expect(summary.yesterday).toMatchObject({ label: "A" });
  });

  test("an optional session does not move the rotation on", async () => {
    const user = await withSeason();
    const { phase } = await today(user, "2026-10-10");
    const c = phase.sessions.find((s: any) => s.label === "C");
    const { workout } = await read(
      call(user, "POST", "/workouts", { sessionId: c.id, performedOn: "2026-10-10" }),
    );

    await call(user, "POST", `/workouts/${workout.id}/finish`, {});

    const summary = await today(user, "2026-10-12");

    expect(summary.phase.sessions.find((s: any) => s.id === summary.nextSessionId).label).toBe("A");
  });

  test("starting while a workout is open carries on with that one", async () => {
    const user = await withSeason();
    const first = await startNext(user, "2026-10-12");
    const second = await startNext(user, "2026-10-12");

    expect(second.id).toBe(first.id);
    expect((await today(user, "2026-10-12")).inProgress.id).toBe(first.id);
  });

  test("the winter program takes over on 20 October, and shows as coming before that", async () => {
    const user = await withSeason();
    await loadProgram(db, user, winter2026);

    expect((await today(user, "2026-10-15")).upcoming).toEqual({
      name: "Vinter 2026/27",
      startsOn: "2026-10-20",
    });

    const winter = await today(user, "2026-10-20");

    expect(winter.program.name).toBe("Vinter 2026/27");
    expect(winter.phase.name).toBe("Volum");
    expect(winter.phase.sessions.find((s: any) => s.id === winter.nextSessionId).label).toBe("U1");
    expect((await today(user, "2026-12-03")).phase.name).toBe("Tung styrke 1");
    expect((await today(user, "2026-12-22")).phase.name).toBe("Lett uke (jul)");
    expect((await today(user, "2027-01-05")).phase.name).toBe("Tung styrke 2");
  });
});

describe("weight suggestions", () => {
  test("follow the progression rule from the last time in the phase", async () => {
    const user = await withSeason();
    const a = await startNext(user, "2026-10-12");

    // 77.5 kg 3 × 6 on 5 October: every rep made, so 80.
    expect(byName(a, "Back Squat").suggestion).toEqual({ weightKg: 80, reason: "increase" });
    expect(byName(a, "Romanian Deadlift").suggestion).toEqual({ weightKg: 85, reason: "increase" });
    expect(byName(a, "Pull-ups").suggestion).toEqual({ weightKg: 7.5, reason: "increase" });
    // Face pull's last sets have no reps logged, so the program's 28 kg stands, set to
    // the nearest the cable tower has.
    expect(byName(a, "Face Pulls").suggestion).toEqual({ weightKg: 28.75, reason: "start" });
    // One set of 10 at 61 kg is not three: stay.
    expect(byName(a, "Seated Cable Row").suggestion).toEqual({ weightKg: 61, reason: "repeat" });
  });

  test("the front page shows the next session at the weights the logger will suggest", async () => {
    const user = await withSeason();
    const { suggestedWeights } = await today(user, "2026-10-12");
    const a = await startNext(user, "2026-10-12");

    for (const entry of a.exercises) {
      expect(suggestedWeights[entry.target.id]).toBe(entry.suggestion.weightKg);
    }
    // Not the program's starting 82.5 kg.
    expect(suggestedWeights[byName(a, "Romanian Deadlift").target.id]).toBe(85);
  });

  test("a new phase starts from its own targets, not the last phase's weights", async () => {
    const user = await withSeason();
    await loadProgram(db, user, winter2026);

    const u1 = await startNext(user, "2026-10-21");

    expect(byName(u1, "Back Squat").suggestion).toEqual({ weightKg: 70, reason: "start" });
  });

  test("through the winter: heavy carries on from volume, Christmas eases off, heavy 2 picks up heavy 1", async () => {
    const user = await newUser();
    await loadProgram(db, user, winter2026);

    /** Do the phase's U1 on a day, with every squat set at one weight and rep count. */
    async function squats(on: string, weightKg: number, reps: number) {
      const { phase } = await today(user, on);
      const session = phase.sessions.find((s: any) => s.label === "U1");
      const { workout } = await read(
        call(user, "POST", "/workouts", { sessionId: session.id, performedOn: on }),
      );
      const detail = (await read(call(user, "GET", `/workouts/${workout.id}`))).workout;
      const squat = byName(detail, "Back Squat");

      for (let set = 0; set < (squat.target.targetSets ?? 1); set++) {
        await call(user, "POST", `/workouts/${workout.id}/sets`, {
          exerciseId: squat.exercise.id,
          setNumber: set + 1,
          reps,
          weightKg,
        });
      }

      await call(user, "POST", `/workouts/${workout.id}/finish`, {});

      return squat.suggestion;
    }

    await squats("2026-11-25", 80, 8);
    // Tung styrke 1 names no weight: the last volume weight, not nothing.
    expect(await squats("2026-12-02", 85, 5)).toEqual({ weightKg: 80, reason: "carried" });
    // The light week: 85 % of 85 kg is 72.25, so 72.5.
    expect(await squats("2026-12-22", 72.5, 5)).toEqual({ weightKg: 72.5, reason: "deload" });
    // Tung styrke 2 starts from Tung styrke 1's last weight, skipping the light week.
    expect(await squats("2026-12-29", 85, 5)).toEqual({ weightKg: 85, reason: "carried" });
  });
});

describe("finishing and opening again", () => {
  test("opening a workout again keeps its effort and notes", async () => {
    const user = await withSeason();
    const a = await startNext(user, "2026-10-12");

    await call(user, "POST", `/workouts/${a.id}/finish`, {
      perceivedExertion: 8,
      notes: "Tung dag",
    });
    await call(user, "POST", `/workouts/${a.id}/finish`, { state: "in_progress" });
    const reopened = (await read(call(user, "GET", `/workouts/${a.id}`))).workout;

    expect([reopened.state, reopened.perceivedExertion, reopened.notes]).toEqual([
      "in_progress",
      8,
      "Tung dag",
    ]);

    await call(user, "POST", `/workouts/${a.id}/finish`, {});
    const done = (await read(call(user, "GET", `/workouts/${a.id}`))).workout;

    expect([done.state, done.perceivedExertion, done.notes]).toEqual(["completed", 8, "Tung dag"]);
  });

  test("only one workout is in progress at a time", async () => {
    const user = await withSeason();
    const { nextSessionId } = await today(user, "2026-10-12");
    const start = () =>
      read(
        call(user, "POST", "/workouts", { sessionId: nextSessionId, performedOn: "2026-10-12" }),
      );
    // Two taps at once start one workout.
    const [first, second] = await Promise.all([start(), start()]);

    expect(second.workout.id).toBe(first.workout.id);

    await call(user, "POST", `/workouts/${first.workout.id}/finish`, {});
    const b = await startNext(user, "2026-10-14");
    const reopen = await call(user, "POST", `/workouts/${first.workout.id}/finish`, {
      state: "in_progress",
    });

    // B is open, so A cannot be opened again until B is finished.
    expect(reopen.status).toBe(409);
    await call(user, "POST", `/workouts/${b.id}/finish`, {});
    expect(
      (await call(user, "POST", `/workouts/${first.workout.id}/finish`, { state: "in_progress" }))
        .status,
    ).toBe(200);
  });
});

describe("logging", () => {
  test("sets are numbered, re-logged, corrected and deleted, and the next session reads them", async () => {
    const user = await withSeason();
    const a = await startNext(user, "2026-10-12");
    const squat = byName(a, "Back Squat").exercise.id;

    for (const [index, reps] of [6, 6, 5].entries()) {
      await call(user, "POST", `/workouts/${a.id}/sets`, {
        exerciseId: squat,
        setNumber: index + 1,
        reps,
        weightKg: 80,
      });
    }

    const second = await read(
      call(user, "POST", `/workouts/${a.id}/sets`, {
        exerciseId: squat,
        setNumber: 2,
        reps: 6,
        weightKg: 80,
      }),
    );
    const detail = (await read(call(user, "GET", `/workouts/${a.id}`))).workout;

    expect(byName(detail, "Back Squat").sets.map((s: any) => [s.setNumber, s.reps])).toEqual([
      [1, 6],
      [2, 6],
      [3, 5],
    ]);

    await call(user, "PATCH", `/sets/${second.set.id}`, { rpe: 8.5 });
    await call(user, "POST", `/workouts/${a.id}/finish`, { perceivedExertion: 8 });

    // B comes next; the A after it holds 80 kg, since set three made only five.
    const b = await startNext(user, "2026-10-14");
    await call(user, "POST", `/workouts/${b.id}/finish`, {});
    const nextA = await startNext(user, "2026-10-16");

    expect(byName(nextA, "Back Squat").suggestion).toEqual({ weightKg: 80, reason: "repeat" });
    expect((await call(user, "DELETE", `/sets/${second.set.id}`)).status).toBe(204);
  });

  test("an exercise the session does not list can still be logged", async () => {
    const user = await withSeason();
    const a = await startNext(user, "2026-10-12");
    const { exercises } = await read(call(user, "GET", "/exercises"));
    const plank = exercises.find((e: any) => e.name === "Plank");

    await call(user, "POST", `/workouts/${a.id}/sets`, {
      exerciseId: plank.id,
      setNumber: 1,
      durationSeconds: 45,
    });

    const detail = (await read(call(user, "GET", `/workouts/${a.id}`))).workout;

    expect(byName(detail, "Plank")).toMatchObject({
      target: null,
      sets: [{ durationSeconds: 45 }],
    });
  });

  test("a workout can be deleted, and another user's are not found", async () => {
    const user = await withSeason();
    const a = await startNext(user, "2026-10-12");
    const squat = byName(a, "Back Squat").exercise.id;
    const { set } = await read(
      call(user, "POST", `/workouts/${a.id}/sets`, {
        exerciseId: squat,
        setNumber: 1,
        reps: 6,
        weightKg: 80,
      }),
    );
    const stranger = await newUser();
    const { phase } = await today(user, "2026-10-12");

    expect((await call(stranger, "GET", `/workouts/${a.id}`)).status).toBe(404);
    // A set needs its number, and an exercise there is: the stranger's own is not.
    expect(
      (await call(user, "POST", `/workouts/${a.id}/sets`, { exerciseId: squat, reps: 6 })).status,
    ).toBe(422);
    expect(
      (await call(user, "POST", `/workouts/${a.id}/sets`, { exerciseId: 999_999, setNumber: 1 }))
        .status,
    ).toBe(422);
    const { exercise: own } = await read(
      call(stranger, "POST", "/exercises", { name: "Stranger's lift" }),
    );
    expect(
      (await call(user, "POST", `/workouts/${a.id}/sets`, { exerciseId: own.id, setNumber: 1 }))
        .status,
    ).toBe(422);
    expect(
      (await call(stranger, "POST", `/workouts/${a.id}/sets`, { exerciseId: squat, setNumber: 1 }))
        .status,
    ).toBe(404);
    expect((await call(stranger, "POST", `/workouts/${a.id}/finish`, {})).status).toBe(404);
    expect((await call(stranger, "PATCH", `/sets/${set.id}`, { reps: 1 })).status).toBe(404);
    expect((await call(stranger, "DELETE", `/sets/${set.id}`)).status).toBe(404);
    expect((await call(stranger, "DELETE", `/workouts/${a.id}`)).status).toBe(404);
    expect(
      (await call(stranger, "POST", "/workouts", { sessionId: phase.sessions[0].id })).status,
    ).toBe(404);

    expect((await call(user, "DELETE", `/workouts/${a.id}`)).status).toBe(204);
    expect((await today(user, "2026-10-12")).inProgress).toBeNull();
  });
});

describe("coach", () => {
  test("answers with the program and log in view, and proposes a session to accept", async () => {
    const user = await withSeason();

    replies.push({
      reply: "**Greit.** Jeg bytter split squat med beinpress i B.",
      proposal: {
        summary: "Beinpress i stedet for split squat",
        sessionLabel: "B",
        exercises: [
          { exerciseName: "Bench Press", sets: 3, reps: "6-8", weightKg: 65 },
          { exerciseName: "Leg Press", sets: 3, reps: "10" },
        ],
      },
    });

    const answer = await read(
      call(user, "POST", "/coach?on=2026-10-10", {
        message: "Beina er slitne etter A",
        locale: "no",
      }),
    );

    expect(answer.messages.map((m: any) => m.content)).toEqual([
      "Beina er slitne etter A",
      "Greit. Jeg bytter split squat med beinpress i B.",
    ]);
    // Streamed as written; saved without the Markdown.
    expect(answer.streamed).toBe("**Greit.** Jeg bytter split squat med beinpress i B.");
    expect(answer.proposal).toMatchObject({ sessionName: "Press + unilaterale bein" });
    expect(prompts[0]).toContain("Next session: A");
    expect(prompts[0]).toContain("Bench Press: 65 kg × 8, 65 kg × 8, 65 kg × 8");

    await call(user, "PUT", "/coach/proposal", {
      sessionId: answer.proposal.sessionId,
      exercises: answer.proposal.exercises,
    });

    const { phase } = await today(user, "2026-10-10");
    const b = phase.sessions.find((s: any) => s.label === "B");

    expect(b.exercises.map((e: any) => e.exercise.name)).toEqual(["Bench Press", "Leg Press"]);
  });

  test("offers no proposal for a session the phase lacks, and answers 502 when the model fails", async () => {
    const user = await withSeason();
    replies.push({
      reply: "Ok.",
      proposal: { summary: "x", sessionLabel: "Z", exercises: [{ exerciseName: "Plank" }] },
    });

    expect(
      (await read(call(user, "POST", "/coach?on=2026-10-10", { message: "Z?", locale: "no" })))
        .proposal,
    ).toBeNull();

    replies.push(new Error("provider down"));

    // The answer has begun when the model fails, so it ends with an error, saving nothing.
    expect((await read(call(user, "POST", "/coach", { message: "Hei", locale: "no" }))).type).toBe(
      "error",
    );
    expect((await read(call(user, "GET", "/coach"))).messages).toHaveLength(2);
  });

  test("a proposal without a word is answered with its summary", async () => {
    const user = await withSeason();

    replies.push({
      reply: "",
      proposal: {
        summary: "Beinpress i stedet for split squat",
        sessionLabel: "B",
        exercises: [{ exerciseName: "Leg Press", sets: 3, reps: "10" }],
      },
    });

    const answer = await read(
      call(user, "POST", "/coach?on=2026-10-10", { message: "Bytt split squat", locale: "no" }),
    );

    expect(answer.messages[1].content).toBe("Beinpress i stedet for split squat");
    expect(answer.proposal).toMatchObject({ sessionLabel: "B" });
  });

  test("an accepted proposal keeps what it leaves out of the exercises that stay", async () => {
    const user = await withSeason();

    replies.push({
      reply: "Jeg tar bort skulderpresset.",
      proposal: {
        summary: "Uten skulderpress",
        sessionLabel: "B",
        exercises: [
          { exerciseName: "Bench Press", sets: 3, reps: "6-8", weightKg: 65 },
          { exerciseName: "Bulgarian Split Squat" },
          { exerciseName: "Face Pulls" },
          { exerciseName: "Tricep Pushdowns" },
        ],
      },
    });

    const answer = await read(
      call(user, "POST", "/coach?on=2026-10-10", { message: "Skulderen verker", locale: "no" }),
    );

    // The model sees the library, increments and supersets, so it can name and keep them.
    expect(prompts[0]).toContain("EXERCISE LIBRARY:");
    // The golf too, so training can serve it; this user has none yet.
    expect(prompts[0]).toContain("GOLF:");
    expect(prompts[0]).toContain("No golf profile or swings yet.");
    expect(prompts[0]).toContain("Face Pulls");
    expect(prompts[0]).toContain("+1.25 kg steps");
    expect(prompts[0]).toContain("superset S");

    await call(user, "PUT", "/coach/proposal", {
      sessionId: answer.proposal.sessionId,
      exercises: answer.proposal.exercises,
    });

    const { phase } = await today(user, "2026-10-10");
    const b = phase.sessions.find((s: any) => s.label === "B");
    const byExercise = (name: string) => b.exercises.find((e: any) => e.exercise.name === name);

    expect(b.exercises).toHaveLength(4);
    expect(byExercise("Face Pulls")).toMatchObject({ incrementKg: 1.25, targetWeightKg: 28 });
    expect(byExercise("Tricep Pushdowns")).toMatchObject({ superset: "S", restSeconds: 60 });
    expect(byExercise("Bench Press")).toMatchObject({ restSeconds: 180 });
  });

  test("a proposal naming an exercise outside the library is left out, and the reply says so", async () => {
    const user = await withSeason();
    const { exercises } = await read(call(user, "GET", "/exercises"));

    replies.push({
      reply: "Bytt til skrå benkpress.",
      proposal: {
        summary: "Skrå benk",
        sessionLabel: "B",
        exercises: [{ exerciseName: "Incline Smith Press", sets: 3, reps: "8" }],
      },
    });

    const answer = await read(
      call(user, "POST", "/coach?on=2026-10-10", { message: "Noe annet enn benk?", locale: "no" }),
    );

    expect(answer.proposal).toBeNull();
    expect(answer.messages.at(-1).content).toContain(
      "Incline Smith Press finnes ikke i øvelsesbiblioteket",
    );

    const { phase } = await today(user, "2026-10-10");
    const accept = await call(user, "PUT", "/coach/proposal", {
      sessionId: phase.sessions[0].id,
      exercises: [{ exerciseName: "Incline Smith Press" }],
    });

    expect(accept.status).toBe(422);
    // Nothing new was added to the library on the way.
    expect((await read(call(user, "GET", "/exercises"))).exercises).toHaveLength(exercises.length);
  });

  test("mid-session, sees the open workout, and a change can be for today only or the program", async () => {
    const user = await withSeason();
    const a = await startNext(user, "2026-10-12");
    const names = a.exercises.map((entry: any) => entry.exercise.name);
    const squat = byName(a, "Back Squat").exercise.id;

    await call(user, "POST", `/workouts/${a.id}/sets`, {
      exerciseId: squat,
      setNumber: 1,
      reps: 6,
      weightKg: 80,
    });

    // Back squat stays (one set logged); the second exercise is swapped for a plank.
    const swapped = [names[0], "Plank", ...names.slice(2)].map((exerciseName: string) => ({
      exerciseName,
    }));
    const proposal = { summary: "Planke i dag", sessionLabel: a.label, exercises: swapped };

    replies.push({ reply: "Ta planke i stedet.", proposal });

    const answer = await read(
      call(user, "POST", "/coach?on=2026-10-12", {
        message: "Korsryggen kjennes stiv",
        locale: "no",
        workoutId: a.id,
      }),
    );

    expect(prompts[0]).toContain("WORKOUT IN PROGRESS:");
    expect(prompts[0]).toContain("Back Squat");
    expect(prompts[0]).toContain("logged 80 kg × 6");
    expect(prompts[0]).toContain("<- doing now");
    expect(answer.proposal).toMatchObject({ sessionId: a.sessionId, workoutId: a.id });

    // Today only: the workout changes, the program does not.
    expect(
      (
        await call(user, "PUT", "/coach/proposal", {
          sessionId: a.sessionId,
          exercises: swapped,
          scope: "today",
          workoutId: a.id,
        })
      ).status,
    ).toBe(200);

    const today1 = (await read(call(user, "GET", `/workouts/${a.id}`))).workout;
    const { phase } = await today(user, "2026-10-12");
    const sessionA = () => phase.sessions.find((s: any) => s.id === a.sessionId);

    expect(today1.changedForToday).toBe(true);
    expect(today1.exercises.map((entry: any) => entry.exercise.name)).toEqual(
      swapped.map((entry) => entry.exerciseName),
    );
    // The squat keeps its targets and its logged set.
    expect(byName(today1, "Back Squat")).toMatchObject({
      target: { targetSets: byName(a, "Back Squat").target.targetSets },
      sets: [{ reps: 6, weightKg: 80 }],
    });
    expect(sessionA().exercises.map((e: any) => e.exercise.name)).toEqual(names);

    // The program: the session changes, and the open workout follows it again.
    const program = [...swapped].reverse();

    await call(user, "PUT", "/coach/proposal", {
      sessionId: a.sessionId,
      exercises: program,
      scope: "program",
      workoutId: a.id,
    });

    const today2 = (await read(call(user, "GET", `/workouts/${a.id}`))).workout;

    expect(today2.changedForToday).toBe(false);
    expect(today2.exercises.map((entry: any) => entry.exercise.name)).toEqual(
      program.map((entry) => entry.exerciseName),
    );

    // Only an open workout of that session can change for today.
    await call(user, "POST", `/workouts/${a.id}/finish`, {});
    expect(
      (
        await call(user, "PUT", "/coach/proposal", {
          sessionId: a.sessionId,
          exercises: swapped,
          scope: "today",
          workoutId: a.id,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await call(user, "PUT", "/coach/proposal", {
          sessionId: a.sessionId,
          exercises: swapped,
          scope: "today",
        })
      ).status,
    ).toBe(422);
  });

  test("before a session: sees it with today's weights, and its weight is today's", async () => {
    const user = await withSeason();
    const { nextSessionId, phase } = await today(user, "2026-10-12");
    const next = phase.sessions.find((s: any) => s.id === nextSessionId);
    const names = next.exercises.map((e: any) => e.exercise.name);
    const proposal = {
      summary: "Tyngre knebøy i dag",
      sessionLabel: next.label,
      exercises: names.map((exerciseName: string) =>
        exerciseName === "Back Squat" ? { exerciseName, weightKg: 87.5 } : { exerciseName },
      ),
    };

    replies.push({ reply: "Knebøyen gikk lett sist: 87,5 i dag.", proposal });

    const answer = await read(
      call(user, "POST", "/coach?on=2026-10-12", {
        message: "Hvordan bør økta gå i dag?",
        locale: "no",
        sessionId: nextSessionId,
      }),
    );

    expect(prompts[0]).toContain("SESSION AHEAD:");
    expect(prompts[0]).toMatch(/Back Squat[^\\]*today \d+(\.\d+)? kg by the progression rule/);
    expect(prompts[0]).toContain("PROGRESS PER LIFT");
    expect(answer.proposal).toMatchObject({
      sessionId: nextSessionId,
      ahead: true,
      workoutId: null,
    });

    // Started with the change: the coach's weight is today's, the program is as it was.
    const a = await startNext(user, "2026-10-12");
    await call(user, "PUT", "/coach/proposal", {
      sessionId: nextSessionId,
      exercises: answer.proposal.exercises,
      scope: "today",
      workoutId: a.id,
    });

    const detail = (await read(call(user, "GET", `/workouts/${a.id}`))).workout;

    expect(byName(detail, "Back Squat").suggestion).toEqual({ weightKg: 87.5, reason: "coach" });
    // Others keep the rule's weight, as the proposal gave none.
    expect(byName(detail, names[1]).suggestion?.reason).not.toBe("coach");
  });

  test("progress per lift: each workout's best set and the trend", async () => {
    const user = await withSeason();
    const { lifts } = await read(call(user, "GET", "/progress?on=2026-10-12"));
    const squat = lifts.find((lift: any) => lift.name === "Back Squat");

    expect(squat.points.length).toBeGreaterThanOrEqual(2);
    expect(squat.points[0]).toMatchObject({ top: { weightKg: expect.any(Number) } });
    expect(["rising", "stalled", "falling", "new"]).toContain(squat.trend.kind);
    expect((await read(call(await newUser(), "GET", "/progress"))).lifts).toEqual([]);
  });

  test("needs a program, and rewrites only the user's own sessions", async () => {
    const user = await newUser();

    expect((await call(user, "POST", "/coach", { message: "Hei", locale: "en" })).status).toBe(409);

    const owner = await withSeason();
    const { phase } = await today(owner, "2026-10-10");

    expect(
      (
        await call(user, "PUT", "/coach/proposal", {
          sessionId: phase.sessions[0].id,
          exercises: [{ exerciseName: "Plank" }],
        })
      ).status,
    ).toBe(404);
  });
});

describe("the coach's memory", () => {
  /** Work deferred past the response, to await in the test. */
  let deferred: Promise<void>[] = [];
  let remembering: ReturnType<typeof testApp>;

  beforeAll(() => {
    remembering = testApp(db, {
      trainingModel: model,
      defer: (task) => void deferred.push(task()),
    });
  });

  const ask = (user: string, method: string, path: string, body?: unknown) =>
    remembering.request(`/api/training${path}`, {
      method,
      headers: { "content-type": "application/json", "x-test-user": user },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const settle = async () => {
    await Promise.all(deferred);
    deferred = [];
  };

  test("a run's time and distance reach the coach, the progress and the next time", async () => {
    const user = await newUser();
    await loadProgram(db, user, winter2027);
    const on = "2026-12-28";
    const { phase } = await read(call(user, "GET", `/today?on=${on}`));
    const session = phase.sessions.find((candidate: any) => candidate.label === "A");
    const start = async (performedOn: string) => {
      const { workout } = await read(
        call(user, "POST", "/workouts", { sessionId: session.id, performedOn }),
      );
      return (await read(call(user, "GET", `/workouts/${workout.id}`))).workout;
    };
    const first = await start(on);

    await call(user, "POST", `/workouts/${first.id}/sets`, {
      exerciseId: byName(first, "Interval Run").exercise.id,
      setNumber: 1,
      durationSeconds: 900,
      distanceMeters: 2500,
    });
    replies.push({ memory: "Runs:\n- Interval Run: 2.5 km" }, { note: "B som planlagt." });
    await ask(user, "POST", `/workouts/${first.id}/finish`, { state: "completed" });
    await settle();

    // Both the memory and the review of the workout.
    expect(prompts[0]).toContain("Interval Run: 15 min, 2.5 km (6:00 min/km)");
    expect(prompts[1]).toContain("Interval Run: 2026-12-28 15 min, 2.5 km (6:00 min/km)");

    const { runs } = await read(call(user, "GET", "/progress?on=2027-01-04"));
    expect(runs).toEqual([
      expect.objectContaining({
        name: "Interval Run",
        points: [{ date: on, durationSeconds: 900, distanceMeters: 2500, pace: 360 }],
      }),
    ]);
    expect(byName(await start("2027-01-04"), "Interval Run").last).toEqual([
      { reps: null, weightKg: null, durationSeconds: 900, distanceMeters: 2500 },
    ]);
  });

  test("folds in a finished workout with how it felt, and the coach reads it", async () => {
    const user = await withSeason();
    const a = await startNext(user, "2026-10-12");
    const squat = byName(a, "Back Squat").exercise.id;

    await call(user, "POST", `/workouts/${a.id}/sets`, {
      exerciseId: squat,
      setNumber: 1,
      reps: 5,
      weightKg: 85,
      rpe: 9,
      notes: "Kneet murret",
    });

    replies.push({ memory: "Lifts:\n- Back Squat: 85 kg × 5 @9 (2026-10-12)" });
    // Then the coach looks at the workout for the next session (its own tests below).
    replies.push({ note: "B som planlagt." });
    await ask(user, "POST", `/workouts/${a.id}/finish`, {
      rating: 2,
      notes: "Sliten, venstre kne",
      locale: "no",
    });
    await settle();

    // The model got the workout with how it went, the notes, and the set's RPE and note.
    expect(prompts[0]).toContain("MEMORY SO FAR:");
    expect(prompts[0]).toContain("went 2/6 (6 is great)");
    expect(prompts[0]).toContain('notes: \\"Sliten, venstre kne\\"');
    expect(prompts[0]).toContain('85 kg × 5 @9 (\\"Kneet murret\\")');
    expect(prompts[0]).toContain("Norwegian (bokmål)");

    const { memory } = await read(ask(user, "GET", "/coach/memory"));
    expect(memory.content).toBe("Lifts:\n- Back Squat: 85 kg × 5 @9 (2026-10-12)");

    // The coach sees the memory and the check-in, then remembers the exchange too.
    replies.push({ reply: "Vi holder 85 kg til kneet er bra." });
    replies.push({ memory: "Body:\n- Venstre kne murrer (2026-10-12)" });
    await read(ask(user, "POST", "/coach?on=2026-10-13", { message: "Kneet?", locale: "no" }));
    await settle();

    expect(prompts[2]).toContain("MEMORY:");
    expect(prompts[2]).toContain("Back Squat: 85 kg × 5 @9 (2026-10-12)");
    expect(prompts[2]).toContain("went 2/6");
    expect(prompts[3]).toContain('The user wrote to the coach: \\"Kneet?\\"');
    expect((await read(ask(user, "GET", "/coach/memory"))).memory.content).toBe(
      "Body:\n- Venstre kne murrer (2026-10-12)",
    );
  });

  test("can be corrected by the user, survives clearing the chat, and a failure keeps it", async () => {
    const user = await withSeason();

    expect((await read(ask(user, "GET", "/coach/memory"))).memory).toBeNull();
    await ask(user, "PUT", "/coach/memory", { content: "Goals and dates:\n- Golf i mars" });
    await ask(user, "DELETE", "/coach");

    replies.push({ reply: "Ok." }, new Error("gateway down"));
    await read(ask(user, "POST", "/coach?on=2026-10-13", { message: "Hei", locale: "no" }));
    await settle();

    expect((await read(ask(user, "GET", "/coach/memory"))).memory.content).toBe(
      "Goals and dates:\n- Golf i mars",
    );
    // Another user's is their own.
    expect((await read(ask(await newUser(), "GET", "/coach/memory"))).memory).toBeNull();
  });
});

describe("the coach's look at a finished workout", () => {
  /** Work deferred past the response, to await in the test. */
  let deferred: Promise<void>[] = [];
  let reviewing: ReturnType<typeof testApp>;

  beforeAll(() => {
    reviewing = testApp(db, {
      trainingModel: model,
      defer: (task) => void deferred.push(task()),
    });
  });

  const ask = (user: string, method: string, path: string, body?: unknown) =>
    reviewing.request(`/api/training${path}`, {
      method,
      headers: { "content-type": "application/json", "x-test-user": user },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const settle = async () => {
    await Promise.all(deferred);
    deferred = [];
  };

  /** A done with a hard squat, its memory and review answered by `review`. */
  async function finishA(user: string, review: object | Error) {
    const a = await startNext(user, "2026-10-12");

    await call(user, "POST", `/workouts/${a.id}/sets`, {
      exerciseId: byName(a, "Back Squat").exercise.id,
      setNumber: 1,
      reps: 6,
      weightKg: 80,
      rpe: 10,
      notes: "Grind",
    });
    replies.push({ memory: "Lifts:\n- Back Squat: 80 kg × 6 @10" }, review);
    await ask(user, "POST", `/workouts/${a.id}/finish`, { rating: 2, locale: "no" });

    return a;
  }

  test("a finish sent twice runs the memory and the review once", async () => {
    const user = await withSeason();
    const a = await finishA(user, { note: "B som planlagt." });

    await settle();
    expect(prompts).toHaveLength(2);

    const again = await ask(user, "POST", `/workouts/${a.id}/finish`, {
      rating: 2,
      locale: "no",
    });

    expect(again.status).toBe(200);
    expect(((await again.json()) as { workout: unknown }).workout).toMatchObject({
      id: a.id,
      state: "completed",
    });
    await settle();
    expect(prompts).toHaveLength(2);
    const { messages } = await read(call(user, "GET", "/coach"));
    expect(
      messages.filter((message: any) => message.content.includes("B som planlagt")),
    ).toHaveLength(1);
  });

  test("adjusts the next session from what the rule cannot see, and it can start with it", async () => {
    const user = await withSeason();

    await finishA(user, {
      note: "Knebøy 80 kg × 6 @10 var tungt. B kortes ned: to sett benk, skulderpress ut.",
      exercises: [
        { exerciseName: "Bench Press", sets: 2, reps: "6-8", weightKg: 65 },
        { exerciseName: "Bulgarian Split Squat" },
      ],
    });

    // Until the review is in, the page is told the coach is still looking.
    expect((await today(user, "2026-10-13")).reviewing).toBe(true);
    await settle();

    // The review saw the workout with its RPE and note, and B with the rule's weights.
    expect(prompts[1]).toContain("SESSION AHEAD:");
    expect(prompts[1]).toContain("B — Press + unilaterale bein");
    expect(prompts[1]).toContain("by the progression rule");
    expect(prompts[1]).toContain('80 kg × 6 @10 (\\"Grind\\")');
    expect(prompts[1]).toContain("most progress per minute");
    // And what was planned but left out: A's other exercises were not logged.
    expect(prompts[1]).toContain("PLANNED BUT NOT DONE (last 4 weeks):");
    expect(prompts[1]).toMatch(/A on 2026-10-12: [^\\]*Romanian Deadlift/);
    expect(prompts[1]).toContain("Norwegian (bokmål)");

    const summary = await today(user, "2026-10-13");
    const b = summary.phase.sessions.find((session: any) => session.label === "B");
    const a = summary.phase.sessions.find((session: any) => session.label === "A");

    // When each session was last done, for the page's list.
    expect(summary.lastDone).toEqual({ [a.id]: "2026-10-12", [b.id]: "2026-10-06" });

    expect(summary.reviewing).toBe(false);
    expect(summary.review.note).toContain("B kortes ned");
    expect(summary.review.proposal).toMatchObject({
      sessionId: b.id,
      sessionLabel: "B",
      workoutId: null,
      ahead: true,
      exercises: [
        { exerciseName: "Bench Press", sets: 2, weightKg: 65 },
        { exerciseName: "Bulgarian Split Squat" },
      ],
    });

    // The coach says it in the conversation too, so it can be asked about.
    const { messages } = await read(call(user, "GET", "/coach"));
    expect(messages[messages.length - 1]).toMatchObject({
      role: "assistant",
      content: summary.review.note,
    });

    // Starting B with it changes today's workout only, and the review is used.
    const { workout } = await read(
      call(user, "POST", "/workouts", { sessionId: b.id, performedOn: "2026-10-13" }),
    );
    expect(
      (
        await call(user, "PUT", "/coach/proposal", {
          sessionId: b.id,
          exercises: summary.review.proposal.exercises,
          scope: "today",
          workoutId: workout.id,
        })
      ).status,
    ).toBe(200);
    expect((await today(user, "2026-10-13")).review).toBeNull();
    expect(await getReview(db, user)).toBeNull();

    const detail = (await read(call(user, "GET", `/workouts/${workout.id}`))).workout;
    expect(byName(detail, "Bench Press").suggestion).toMatchObject({
      weightKg: 65,
      reason: "coach",
    });
    expect(byName(detail, "Dumbbell Shoulder Press")).toBeUndefined();
  });

  test("says when it goes as planned, can be put aside, and the next workout replaces it", async () => {
    const user = await withSeason();

    await finishA(user, { note: "Alt satt. B som planlagt med benk på 65 kg." });
    await settle();

    let summary = await today(user, "2026-10-13");
    expect(summary.review).toEqual({
      note: "Alt satt. B som planlagt med benk på 65 kg.",
      proposal: null,
    });

    // Another user sees nothing of it.
    expect((await today(await newUser(), "2026-10-13")).review).toBeNull();

    expect((await ask(user, "DELETE", "/coach/review")).status).toBe(204);
    expect((await today(user, "2026-10-13")).review).toBeNull();

    // A change naming an exercise the library lacks is left out, and the note says why.
    const user2 = await withSeason();

    await finishA(user2, {
      note: "Bytt til landmine.",
      exercises: [{ exerciseName: "Landmine Press" }],
    });
    await settle();
    summary = await today(user2, "2026-10-13");
    expect(summary.review.proposal).toBeNull();
    expect(summary.review.note).toContain("Landmine Press finnes ikke i øvelsesbiblioteket");

    // Finishing the next workout drops the review of the one before at once.
    const b = await startNext(user2, "2026-10-13");
    await call(user2, "POST", `/workouts/${b.id}/finish`, {});
    expect(await getReview(db, user2)).toBeNull();
  });

  test("a failure leaves no review, and only a completed workout is looked at", async () => {
    const user = await withSeason();

    await finishA(user, new Error("gateway down"));
    await settle();
    expect(await getReview(db, user)).toBeNull();

    const a = await startNext(user, "2026-10-13");
    replies.push({ memory: "Hoppet over A." });
    await ask(user, "POST", `/workouts/${a.id}/finish`, { state: "skipped" });
    await settle();
    expect(prompts).toHaveLength(3);
    expect(await getReview(db, user)).toBeNull();
  });
});

describe("exercises", () => {
  test("the library is there for every user, and names are unique ignoring case", async () => {
    const user = await newUser();
    const { exercises } = await read(call(user, "GET", "/exercises"));

    expect(exercises.length).toBe(63);
    expect((await call(user, "POST", "/exercises", { name: "Landmine Press" })).status).toBe(201);
    expect((await call(user, "POST", "/exercises", { name: "landmine press" })).status).toBe(409);
    expect((await call(user, "POST", "/exercises", { name: "bench press" })).status).toBe(409);
  });
});
