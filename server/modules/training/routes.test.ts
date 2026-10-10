import { MockLanguageModelV4 } from "ai/test";
import { beforeAll, beforeEach, describe, expect, test } from "vite-plus/test";
import { createApp } from "../../app.js";
import type { Database } from "../../db/database.js";
import { createTestDatabase } from "../../test/database.js";

/**
 * The model's replies, in order. Each call takes the next one; an Error is thrown instead,
 * as a provider outage would be.
 */
let replies: (object | Error)[] = [];
let prompts: string[] = [];

const model = new MockLanguageModelV4({
  doGenerate: async (options) => {
    prompts.push(JSON.stringify(options.prompt));
    const reply = replies.shift();

    if (reply === undefined) {
      throw new Error("The test gave the model nothing to say");
    }

    if (reply instanceof Error) {
      throw reply;
    }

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
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 1, text: 1, reasoning: undefined },
      },
      warnings: [],
    };
  },
});

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  const db: Database = await createTestDatabase();

  app = createApp({
    database: () => db,
    authenticate: async (request) => request.headers.get("x-test-user"),
    authHandler: async () => new Response(null, { status: 404 }),
    lookupVehicle: null,
    fetchHousePriceIndex: async () => [],
    cronSecret: null,
    trainingModel: model,
  });
});

beforeEach(() => {
  replies = [];
  prompts = [];
});

const newUser = () => `user_${crypto.randomUUID()}`;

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

async function read<T = any>(response: Response | Promise<Response>): Promise<T> {
  return (await response).json() as Promise<T>;
}

/** What the model answers when asked for a program: one week, two workouts. */
const blueprint = {
  name: "Styrkeblokk",
  goalType: "strength",
  daysPerWeek: 2,
  totalWeeks: 4,
  weekFocus: "Base",
  workouts: [
    {
      name: "Underkropp",
      dayOfWeek: 1,
      exercises: [
        { exerciseName: "back squat", sets: 4, reps: "5", weightKg: 100 },
        { exerciseName: "Sled Push", sets: 3, reps: "20 m" },
      ],
    },
    {
      name: "Overkropp",
      dayOfWeek: 4,
      exercises: [{ exerciseName: "Bench Press", sets: 3, reps: "8", rpe: 7 }],
    },
  ],
};

/** A user with an active program made from `blueprint`; returns the program tree. */
async function withProgram(user: string) {
  replies.push(blueprint);
  const response = await call(user, "POST", "/programs", {
    description: "Bli sterkere, to dager i uka",
    locale: "no",
  });

  expect(response.status).toBe(201);

  return (await read(response)).program;
}

describe("authentication", () => {
  test("every training route refuses a request without a signed-in user", async () => {
    for (const [method, path] of [
      ["GET", "/programs"],
      ["GET", "/programs/active"],
      ["POST", "/programs"],
      ["GET", "/workouts/1"],
      ["GET", "/exercises"],
      ["GET", "/check-ins"],
      ["POST", "/coach"],
      ["POST", "/onboarding"],
    ] as const) {
      const response = await call(null, method, path, method === "GET" ? undefined : {});

      expect(response.status, `${method} ${path}`).toBe(401);
    }
  });
});

describe("exercises", () => {
  test("the built-in library is there for every user", async () => {
    const { exercises } = await read(call(newUser(), "GET", "/exercises"));

    expect(exercises.length).toBeGreaterThan(40);
    expect(exercises.find((exercise: any) => exercise.name === "Bench Press")).toMatchObject({
      modality: "strength",
      custom: false,
    });
  });

  test("a user's own exercise is theirs alone, and names are unique ignoring case", async () => {
    const user = newUser();
    const created = await call(user, "POST", "/exercises", { name: "Landmine Press" });

    expect(created.status).toBe(201);
    expect((await read(created)).exercise).toMatchObject({ name: "Landmine Press", custom: true });
    expect((await call(user, "POST", "/exercises", { name: "landmine press" })).status).toBe(409);
    expect((await call(user, "POST", "/exercises", { name: "bench press" })).status).toBe(409);

    const others = (await read(call(newUser(), "GET", "/exercises"))).exercises;

    expect(others.some((exercise: any) => exercise.name === "Landmine Press")).toBe(false);
  });
});

describe("programs", () => {
  test("are generated from one week, expanded to the whole block", async () => {
    const program = await withProgram(newUser());

    expect(program).toMatchObject({ name: "Styrkeblokk", status: "active", totalWeeks: 4 });
    expect(program.weeks.map((week: any) => week.weekNumber)).toEqual([1, 2, 3, 4]);
    expect(program.weeks[3].isDeload).toBe(true);

    const squats = program.weeks.map((week: any) => week.workouts[0].exercises[0]);

    // Matched to the library's "Back Squat" whatever the case, and progressed weekly.
    expect(squats[0].exercise.name).toBe("Back Squat");
    expect(squats.map((squat: any) => squat.targetWeightKg)).toEqual([100, 102.5, 105, 100]);
    // The prompt said which language to answer in.
    expect(prompts[0]).toContain("Norwegian (bokmål)");
  });

  test("an exercise the library lacks is added to the user's own, not dropped", async () => {
    const user = newUser();
    const program = await withProgram(user);

    expect(program.weeks[0].workouts[0].exercises.map((e: any) => e.exercise.name)).toEqual([
      "Back Squat",
      "Sled Push",
    ]);

    const { exercises } = await read(call(user, "GET", "/exercises"));

    expect(exercises.find((exercise: any) => exercise.name === "Sled Push")?.custom).toBe(true);
  });

  test("a new program retires the active one", async () => {
    const user = newUser();
    const first = await withProgram(user);
    const second = await withProgram(user);
    const { programs } = await read(call(user, "GET", "/programs"));

    expect(programs.map((program: any) => [program.id, program.status])).toEqual([
      [second.id, "active"],
      [first.id, "archived"],
    ]);
    expect((await read(call(user, "GET", "/programs/active"))).program.id).toBe(second.id);
  });

  test("a reply that does not fit the schema answers 502", async () => {
    const user = newUser();
    replies.push({ ...blueprint, workouts: [{ name: "Tom", dayOfWeek: 1, exercises: [] }] });

    const response = await call(user, "POST", "/programs", { description: "x", locale: "en" });

    expect(response.status).toBe(502);
    expect((await read(call(user, "GET", "/programs"))).programs).toEqual([]);
  });

  test("a failed model call answers 502 and stores nothing", async () => {
    const user = newUser();
    replies.push(new Error("provider down"));

    const response = await call(user, "POST", "/programs", { description: "x", locale: "en" });

    expect(response.status).toBe(502);
    expect((await read(call(user, "GET", "/programs"))).programs).toEqual([]);
  });

  test("can be renamed, reactivated and deleted, by their owner only", async () => {
    const user = newUser();
    const first = await withProgram(user);
    const second = await withProgram(user);
    const stranger = newUser();

    expect((await call(stranger, "GET", `/programs/${first.id}`)).status).toBe(404);
    expect((await call(stranger, "PATCH", `/programs/${first.id}`, { name: "Mine" })).status).toBe(
      404,
    );
    expect((await call(stranger, "DELETE", `/programs/${first.id}`)).status).toBe(404);

    await call(user, "PATCH", `/programs/${first.id}`, { name: "Første", status: "active" });
    const { programs } = await read(call(user, "GET", "/programs"));

    expect(Object.fromEntries(programs.map((p: any) => [p.id, [p.name, p.status]]))).toEqual({
      [first.id]: ["Første", "active"],
      [second.id]: ["Styrkeblokk", "archived"],
    });

    expect((await call(user, "DELETE", `/programs/${second.id}`)).status).toBe(204);
    expect((await call(user, "GET", `/programs/${second.id}`)).status).toBe(404);
  });
});

describe("workouts", () => {
  test("sets are numbered, re-logged, corrected and deleted", async () => {
    const user = newUser();
    const program = await withProgram(user);
    const workout = program.weeks[0].workouts[0];
    const squat = workout.exercises[0];

    const first = await read(
      call(user, "POST", `/workouts/${workout.id}/sets`, {
        workoutExerciseId: squat.id,
        reps: 5,
        weightKg: 100,
      }),
    );
    const second = await read(
      call(user, "POST", `/workouts/${workout.id}/sets`, {
        workoutExerciseId: squat.id,
        reps: 5,
        weightKg: 102.5,
      }),
    );

    expect([first.set.setNumber, second.set.setNumber]).toEqual([1, 2]);

    // Logging set 1 again replaces it rather than failing.
    await call(user, "POST", `/workouts/${workout.id}/sets`, {
      workoutExerciseId: squat.id,
      setNumber: 1,
      reps: 4,
      weightKg: 100,
    });
    await call(user, "PATCH", `/sets/${second.set.id}`, { rpe: 8.5 });

    const detail = (await read(call(user, "GET", `/workouts/${workout.id}`))).workout;

    expect(detail.exercises[0].sets.map((set: any) => [set.setNumber, set.reps, set.rpe])).toEqual([
      [1, 4, null],
      [2, 5, 8.5],
    ]);
    expect(detail.date).toBe(program.startDate);

    expect((await call(user, "DELETE", `/sets/${second.set.id}`)).status).toBe(204);
    expect((await call(user, "DELETE", `/sets/${second.set.id}`)).status).toBe(404);
  });

  test("an exercise from another workout cannot be logged here", async () => {
    const user = newUser();
    const program = await withProgram(user);
    const [monday, thursday] = program.weeks[0].workouts;

    const response = await call(user, "POST", `/workouts/${monday.id}/sets`, {
      workoutExerciseId: thursday.exercises[0].id,
      reps: 8,
    });

    expect(response.status).toBe(404);
  });

  test("another user's workout and sets are not found", async () => {
    const user = newUser();
    const program = await withProgram(user);
    const workout = program.weeks[0].workouts[0];
    const { set } = await read(
      call(user, "POST", `/workouts/${workout.id}/sets`, {
        workoutExerciseId: workout.exercises[0].id,
        reps: 5,
      }),
    );
    const stranger = newUser();

    expect((await call(stranger, "GET", `/workouts/${workout.id}`)).status).toBe(404);
    expect(
      (
        await call(stranger, "POST", `/workouts/${workout.id}/sets`, {
          workoutExerciseId: workout.exercises[0].id,
          reps: 1,
        })
      ).status,
    ).toBe(404);
    expect((await call(stranger, "POST", `/workouts/${workout.id}/complete`, {})).status).toBe(404);
    expect((await call(stranger, "PATCH", `/sets/${set.id}`, { reps: 1 })).status).toBe(404);
    expect((await call(stranger, "DELETE", `/sets/${set.id}`)).status).toBe(404);
  });

  test("can be completed with how hard it felt, and put back to planned", async () => {
    const user = newUser();
    const workout = (await withProgram(user)).weeks[0].workouts[0];

    const done = await read(
      call(user, "POST", `/workouts/${workout.id}/complete`, { perceivedExertion: 8 }),
    );

    expect(done.workout).toMatchObject({ status: "completed", perceivedExertion: 8 });
    expect(done.workout.completedAt).not.toBeNull();

    const undone = await read(
      call(user, "POST", `/workouts/${workout.id}/complete`, { status: "planned" }),
    );

    expect(undone.workout).toMatchObject({ status: "planned", completedAt: null });
  });
});

describe("check-ins", () => {
  test("go to the current week, once per week", async () => {
    const user = newUser();
    const program = await withProgram(user);

    await call(user, "POST", "/check-ins", { fatigueLevel: 6, sleepQuality: 7 });
    await call(user, "POST", "/check-ins", { fatigueLevel: 4, availableDays: 3 });

    const { week, checkIn, history } = await read(call(user, "GET", "/check-ins"));

    expect(week).toMatchObject({ id: program.weeks[0].id, programName: "Styrkeblokk" });
    expect(checkIn).toMatchObject({ fatigueLevel: 4, sleepQuality: null, availableDays: 3 });
    expect(history).toHaveLength(1);
  });

  test("need a program, and only the user's own weeks", async () => {
    const user = newUser();

    expect((await call(user, "POST", "/check-ins", { fatigueLevel: 5 })).status).toBe(404);

    const program = await withProgram(newUser());
    const response = await call(user, "POST", "/check-ins", {
      weekId: program.weeks[0].id,
      fatigueLevel: 5,
    });

    expect(response.status).toBe(404);
  });
});

describe("coach", () => {
  test("answers, remembers the conversation and proposes a week to accept", async () => {
    const user = newUser();
    const program = await withProgram(user);

    replies.push({
      reply: "**Klart.** Jeg flytter overkroppen til fredag.",
      proposal: {
        summary: "Overkropp på fredag",
        weekNumber: 1,
        workouts: [{ ...blueprint.workouts[0] }, { ...blueprint.workouts[1], dayOfWeek: 5 }],
      },
    });

    const answer = await read(
      call(user, "POST", "/coach", { message: "Kan jeg trene fredag i stedet?", locale: "no" }),
    );

    expect(answer.messages.map((m: any) => [m.role, m.content])).toEqual([
      ["user", "Kan jeg trene fredag i stedet?"],
      ["assistant", "Klart. Jeg flytter overkroppen til fredag."],
    ]);
    expect(answer.proposal.weekId).toBe(program.weeks[0].id);
    expect(prompts[1]).toContain("Week 1 of 4");

    const applied = await call(user, "PUT", "/coach/proposal", {
      weekId: answer.proposal.weekId,
      workouts: answer.proposal.workouts,
    });

    expect(applied.status).toBe(200);

    const week = (await read(call(user, "GET", "/programs/active"))).program.weeks[0];

    expect(week.workouts.map((workout: any) => workout.dayOfWeek)).toEqual([1, 5]);
    expect((await read(call(user, "GET", "/coach"))).messages).toHaveLength(2);

    // The next message carries the conversation so far.
    replies.push({ reply: "Bra." });
    await call(user, "POST", "/coach", { message: "Takk", locale: "no" });

    expect(prompts[2]).toContain("Coach: Klart.");
  });

  test("a proposal for a week the program lacks is not offered", async () => {
    const user = newUser();
    await withProgram(user);
    replies.push({ reply: "Ok.", proposal: { summary: "x", weekNumber: 9, workouts: [] } });

    const answer = await read(call(user, "POST", "/coach", { message: "Uke 9?", locale: "no" }));

    expect(answer.proposal).toBeNull();
  });

  test("needs an active program, and can only rewrite the user's own weeks", async () => {
    const user = newUser();

    expect((await call(user, "POST", "/coach", { message: "Hei", locale: "en" })).status).toBe(409);

    const program = await withProgram(newUser());
    const response = await call(user, "PUT", "/coach/proposal", {
      weekId: program.weeks[0].id,
      workouts: [],
    });

    expect(response.status).toBe(404);
  });

  test("the conversation can be cleared", async () => {
    const user = newUser();
    await withProgram(user);
    replies.push({ reply: "Hei!" });
    await call(user, "POST", "/coach", { message: "Hei", locale: "no" });

    expect((await call(user, "DELETE", "/coach")).status).toBe(204);
    expect((await read(call(user, "GET", "/coach"))).messages).toEqual([]);
  });
});

describe("onboarding", () => {
  const preview = {
    name: "Tre dager styrke",
    description: "Grunnleggende styrke",
    daysPerWeek: 3,
    duration: "6 uker",
    focus: "Styrke",
    sampleWorkouts: ["Helkropp A", "Helkropp B"],
  };

  test("asks, and offers a preview when it has enough", async () => {
    replies.push({ response: "Hvor mange dager i uka kan du trene?" });

    expect(
      await read(call(newUser(), "POST", "/onboarding", { message: "Bli sterk", locale: "no" })),
    ).toEqual({ response: "Hvor mange dager i uka kan du trene?" });
  });

  test("asks a second time for a preview when one is demanded and the first lacks it", async () => {
    replies.push(
      { response: "La meg oppsummere." },
      { response: "Her er den.", programPreview: preview },
    );

    const answer = await read(
      call(newUser(), "POST", "/onboarding", {
        message: "Lag den nå",
        history: [{ role: "user", content: "Bli sterk, tre dager" }],
        forcePreview: true,
        locale: "no",
      }),
    );

    expect(answer).toEqual({ response: "La meg oppsummere.", programPreview: preview });
    expect(prompts).toHaveLength(2);
  });
});
