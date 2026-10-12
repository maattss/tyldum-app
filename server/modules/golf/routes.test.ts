import { beforeAll, describe, expect, test } from "vite-plus/test";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof testApp>;

beforeAll(async () => {
  const db = await createTestDatabase();

  app = testApp(db);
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
