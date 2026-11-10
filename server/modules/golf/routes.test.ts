import { MockLanguageModelV4 } from "ai/test";
import { beforeAll, beforeEach, describe, expect, test } from "vite-plus/test";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof testApp>;

/** The swing coach's replies, in order; an Error is thrown instead, as an outage would be. */
let replies: (object | Error)[] = [];
/** What the coach was sent: the prompt's text and how many images came with it. */
let sent: { text: string; images: number }[] = [];

const model = new MockLanguageModelV4({
  doGenerate: async (options) => {
    // The user message's parts: the prompt's text, then the keyframes (as files).
    const parts = options.prompt.flatMap((message) =>
      message.role === "user" ? message.content : [],
    );
    sent.push({
      text: parts.map((part) => (part.type === "text" ? part.text : "")).join(""),
      images: parts.filter((part) => part.type === "file").length,
    });
    const reply = replies.shift();

    if (reply === undefined || reply instanceof Error) {
      throw reply ?? new Error("The test gave the coach nothing to say");
    }

    return {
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

beforeAll(async () => {
  const db = await createTestDatabase();

  app = testApp(db, { golfModel: model });
});

beforeEach(() => {
  replies = [];
  sent = [];
});

const newUser = () => `user_${crypto.randomUUID()}`;

function call(user: string | null, method: string, body?: unknown, path = "/api/golf/profile") {
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (user !== null) {
    headers["x-test-user"] = user;
  }

  return app.request(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("golf profile", () => {
  test("needs a signed-in user", async () => {
    expect((await call(null, "GET")).status).toBe(401);
    expect((await call(null, "PUT", { handicap: 10, mainFault: null })).status).toBe(401);
  });

  test("is empty until saved, then saved and updated", async () => {
    const user = newUser();

    expect(await (await call(user, "GET")).json()).toEqual({
      profile: { handicap: null, mainFault: null },
    });

    await call(user, "PUT", { handicap: 18.4, mainFault: "slice" });
    await call(user, "PUT", { handicap: 17.9, mainFault: "slice" });

    expect(await (await call(user, "GET")).json()).toEqual({
      profile: { handicap: 17.9, mainFault: "slice" },
    });
    // Another user's profile is their own.
    expect(await (await call(newUser(), "GET")).json()).toEqual({
      profile: { handicap: null, mainFault: null },
    });
  });

  test("takes a plus handicap as negative and refuses nonsense", async () => {
    const user = newUser();

    expect((await call(user, "PUT", { handicap: -1.2, mainFault: null })).status).toBe(200);
    expect((await call(user, "PUT", { handicap: 60, mainFault: null })).status).toBe(422);
    expect((await call(user, "PUT", { handicap: 12.34, mainFault: null })).status).toBe(422);
    expect((await call(user, "PUT", { handicap: 12, mainFault: "yips" })).status).toBe(422);
  });
});

describe("golf bag", () => {
  const bag = (user: string | null, method: string, body?: unknown) =>
    call(user, method, body, "/api/golf/bag");
  const club = (id: string, carry: number | null, name = id) => ({ id, name, model: "", carry });
  const saved = async (user: string) =>
    ((await (await bag(user, "GET")).json()) as { clubs: { id: string }[] }).clubs;

  test("needs a signed-in user", async () => {
    expect((await bag(null, "GET")).status).toBe(401);
    expect((await bag(null, "PUT", { clubs: [] })).status).toBe(401);
  });

  test("is null until saved, then saved longest first, beside the profile", async () => {
    const user = newUser();

    expect(await (await bag(user, "GET")).json()).toEqual({ clubs: null });

    await call(user, "PUT", { handicap: 15, mainFault: "slice" });
    const put = await bag(user, "PUT", {
      clubs: [club("putter", null), club("7i", 145, " 7-jern "), club("driver", 225)],
    });

    expect(put.status).toBe(200);
    expect(await put.json()).toEqual({
      clubs: [club("driver", 225), club("7i", 145, "7-jern"), club("putter", null)],
    });
    expect((await saved(user)).map((c) => c.id)).toEqual(["driver", "7i", "putter"]);
    // Saving the bag leaves the profile alone, and the other way round.
    expect(await (await call(user, "GET")).json()).toEqual({
      profile: { handicap: 15, mainFault: "slice" },
    });
    await call(user, "PUT", { handicap: 14.8, mainFault: "slice" });
    expect(await saved(user)).toHaveLength(3);
    expect(await (await bag(newUser(), "GET")).json()).toEqual({ clubs: null });
  });

  test("refuses nonsense", async () => {
    const user = newUser();

    expect((await bag(user, "PUT", { clubs: [club("a", 0)] })).status).toBe(422);
    expect((await bag(user, "PUT", { clubs: [club("a", 401)] })).status).toBe(422);
    expect((await bag(user, "PUT", { clubs: [club("a", 145.5)] })).status).toBe(422);
    expect((await bag(user, "PUT", { clubs: [club("a", 100, " ")] })).status).toBe(422);
    expect((await bag(user, "PUT", { clubs: [club("a", 100), club("a", 90)] })).status).toBe(422);
  });

  test("a wedge keeps its half and three-quarter carry, in order", async () => {
    const user = newUser();
    const wedge = { ...club("56", 80), half: 40, threeQuarter: 60 };

    const put = await bag(user, "PUT", { clubs: [wedge, club("pw", 115)] });

    expect(put.status).toBe(200);
    expect(await saved(user)).toEqual([club("pw", 115), wedge]);

    for (const wrong of [
      { ...wedge, half: 60, threeQuarter: 40 },
      { ...wedge, threeQuarter: 80 },
      { ...wedge, carry: null },
    ]) {
      expect((await bag(user, "PUT", { clubs: [wrong] })).status).toBe(422);
    }
  });
});

describe("swings", () => {
  const swings = (user: string | null, method: string, body?: unknown, id = "") =>
    call(user, method, body, `/api/golf/swings${id}`);
  const tiny = "data:image/jpeg;base64,/9j/4AAQ";
  const swing = {
    recordedOn: "2026-10-19",
    club: "7-iron",
    cameraAngle: "down_the_line",
    phases: { address: 2.82, top: 3.27, impact: 3.58, finish: 4.13 },
    measurements: {
      spineAtAddress: 40.3,
      spineAtImpact: 40.1,
      earlyExtension: 3.8,
      headToTop: 3.2,
      headToImpact: 8.1,
      handsOutside: 15.2,
    },
    keyframes: [{ phase: "impact", image: tiny }],
    notes: "",
    videoKey: "a1b2",
  };

  test("needs a signed-in user", async () => {
    expect((await swings(null, "GET")).status).toBe(401);
    expect((await swings(null, "POST", swing)).status).toBe(401);
  });

  test("are saved, listed newest first, and deleted, each user's their own", async () => {
    const user = newUser();
    const other = newUser();

    const first = await swings(user, "POST", swing);
    const second = await swings(user, "POST", { ...swing, recordedOn: "2026-10-20" });

    expect(first.status).toBe(201);
    const { swing: saved } = (await second.json()) as { swing: { id: number } };
    const listed = (await (await swings(user, "GET")).json()) as {
      swings: { recordedOn: string; measurements: unknown }[];
    };

    expect(listed.swings.map((row) => row.recordedOn)).toEqual(["2026-10-20", "2026-10-19"]);
    expect(listed.swings[0]?.measurements).toEqual(swing.measurements);
    expect(await (await swings(other, "GET")).json()).toEqual({ swings: [] });

    // The list leaves the keyframes out; each swing has them on its own.
    expect(listed.swings[0]).not.toHaveProperty("keyframes");
    const one = (await (await swings(user, "GET", undefined, `/${saved.id}`)).json()) as {
      swing: { keyframes: unknown };
    };
    expect(one.swing.keyframes).toEqual(swing.keyframes);
    expect((await swings(other, "GET", undefined, `/${saved.id}`)).status).toBe(404);
    expect((await swings(user, "GET", undefined, "/nope")).status).toBe(404);

    expect((await swings(other, "DELETE", undefined, `/${saved.id}`)).status).toBe(404);
    expect((await swings(user, "DELETE", undefined, `/${saved.id}`)).status).toBe(204);
    expect((await swings(user, "DELETE", undefined, `/${saved.id}`)).status).toBe(404);
  });

  test("keyframes must be small JPEGs, at most one per phase", async () => {
    const user = newUser();
    const big = `data:image/jpeg;base64,${"A".repeat(80_000)}`;

    for (const keyframes of [
      [{ phase: "impact", image: "data:image/png;base64,iVBOR" }],
      [{ phase: "impact", image: big }],
      Array.from({ length: 5 }, () => ({ phase: "top", image: tiny })),
    ]) {
      expect((await swings(user, "POST", { ...swing, keyframes })).status).toBe(422);
    }
  });
});

describe("swing coach", () => {
  const swing = {
    recordedOn: "2026-10-19",
    club: "7-iron",
    cameraAngle: "down_the_line",
    phases: { address: 2.82, top: 3.27, impact: 3.58, finish: 4.13 },
    measurements: {
      spineAtAddress: 40.3,
      spineAtImpact: 40.1,
      earlyExtension: 3.8,
      headToTop: 3.2,
      headToImpact: 8.1,
      handsOutside: 5.3,
    },
    keyframes: [
      { phase: "address", image: "data:image/jpeg;base64,/9j/4AAQ" },
      { phase: "impact", image: "data:image/jpeg;base64,/9j/4AAQ" },
    ],
    notes: "Felt quick from the top",
    videoKey: null,
  };
  const coachIt = (user: string | null, id: number, locale = "no") =>
    call(user, "POST", { locale }, `/api/golf/swings/${id}/coach`);

  async function saved(user: string): Promise<number> {
    const response = await call(user, "POST", swing, "/api/golf/swings");

    return ((await response.json()) as { swing: { id: number } }).swing.id;
  }

  test("reads the swing with its keyframes and profile, keeps library drills only", async () => {
    const user = newUser();
    await call(user, "PUT", { handicap: 15, mainFault: "slice" });
    const id = await saved(user);
    replies = [
      {
        summary: "Stabil ryggvinkel gjennom treffet.",
        points: ["**Hold** tempoet fra toppen."],
        drills: [
          { id: "pump-drill", why: "Rolig overgang." },
          { id: "made-up-drill", why: "Finnes ikke." },
        ],
      },
    ];

    const response = await coachIt(user, id);
    const body = (await response.json()) as {
      swing: { coaching: { points: string[]; drills: { id: string }[] }; coachedAt: string };
    };

    expect(response.status).toBe(200);
    expect(body.swing.coaching.points).toEqual(["Hold tempoet fra toppen."]);
    expect(body.swing.coaching.drills.map((drill) => drill.id)).toEqual(["pump-drill"]);
    expect(body.swing.coachedAt).not.toBeNull();
    expect(sent[0]?.images).toBe(2);
    expect(sent[0]?.text).toContain("Handicap: 15. Main fault: Slice.");
    expect(sent[0]?.text).toContain("Felt quick from the top");
    expect(sent[0]?.text).toContain("pump-drill");

    // Saved with the swing.
    const list = (await (await call(user, "GET", undefined, "/api/golf/swings")).json()) as {
      swings: { coaching: unknown }[];
    };
    expect(list.swings[0]?.coaching).toEqual(body.swing.coaching);
  });

  test("an outage is a 502 and leaves the swing as it was", async () => {
    const user = newUser();
    const id = await saved(user);
    replies = [new Error("gateway down")];

    expect((await coachIt(user, id)).status).toBe(502);
    const list = (await (await call(user, "GET", undefined, "/api/golf/swings")).json()) as {
      swings: { coaching: unknown }[];
    };
    expect(list.swings[0]?.coaching).toBeNull();
  });

  test("only the owner's swing, and only a signed-in user", async () => {
    const user = newUser();
    const id = await saved(user);

    expect((await coachIt(null, id)).status).toBe(401);
    expect((await coachIt(newUser(), id)).status).toBe(404);
    expect(sent).toEqual([]);
  });
});
