import { beforeAll, describe, expect, test } from "vite-plus/test";
import { createApp } from "../../app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  const db = await createTestDatabase();

  app = createApp({
    database: () => db,
    authenticate: async (request) => request.headers.get("x-test-user"),
    authHandler: async () => new Response(null, { status: 404 }),
    lookupVehicle: null,
    fetchHousePriceIndex: async () => [],
    cronSecret: null,
    trainingModel: "unused/in-these-tests",
    aiCredits: async () => ({ balance: 0, used: 0 }),
  });
});

const newUser = () => `user_${crypto.randomUUID()}`;

function call(user: string | null, method: string, body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (user !== null) {
    headers["x-test-user"] = user;
  }

  return app.request("/api/golf/profile", {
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
