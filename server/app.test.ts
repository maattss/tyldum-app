import { beforeAll, describe, expect, test } from "vite-plus/test";
import { kr } from "../src/modules/budget/domain/money.js";
import { ANIMATION_IDS } from "../src/modules/training/domain/exercise-guide.js";
import { eq } from "drizzle-orm";
import { authUsers } from "./db/auth-schema.js";
import { todos } from "./modules/todo/schema.js";
import { exerciseAnimations } from "./modules/training/schema.js";
import { testApp } from "./test/app.js";
import type { Database } from "./db/database.js";
import { createTestDatabase } from "./test/database.js";

let app: ReturnType<typeof testApp>;
let db: Database;

beforeAll(async () => {
  db = await createTestDatabase();

  // Stands in for the session check: the signed-in user is whatever this header says.
  app = testApp(db);
});

const newUser = () => `user_${crypto.randomUUID()}`;

/** A request as a signed-in user, with an optional JSON body. */
function call(user: string | null, method: string, path: string, body?: unknown) {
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

describe("authentication", () => {
  test("every route refuses a request without a signed-in user", async () => {
    for (const [method, path] of [
      ["GET", "/api/budget/assets"],
      ["GET", "/api/budget/finances"],
      ["POST", "/api/budget/assets"],
      ["PUT", "/api/budget/asset-values/2026/8"],
      ["GET", "/api/ai/credits"],
    ] as const) {
      const response = await call(null, method, path, method === "GET" ? undefined : {});

      expect(response.status, `${method} ${path}`).toBe(401);
    }
  });
});

describe("ownership", () => {
  test("a user's rows go with the user", async () => {
    const user = newUser();

    expect((await call(user, "POST", "/api/todo", { text: "Kjøp melk" })).status).toBe(201);
    await db.delete(authUsers).where(eq(authUsers.id, user));

    expect(await db.select().from(todos).where(eq(todos.userId, user))).toEqual([]);
  });
});

describe("caching", () => {
  test("no response is stored, signed in or not", async () => {
    for (const user of [null, newUser()]) {
      const response = await call(user, "GET", "/api/todo");

      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  test("a route that says otherwise keeps its own", async () => {
    const [sourceId] = ANIMATION_IDS;

    await db
      .insert(exerciseAnimations)
      .values({ sourceId: sourceId!, gif: new Uint8Array([71, 73, 70]) });
    const response = await call(newUser(), "GET", `/api/training/animations/${sourceId}`);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
  });
});

describe("cross-site requests", () => {
  test("a form post or bodiless delete from another origin is refused", async () => {
    const user = newUser();

    for (const [method, contentType] of [
      ["POST", "application/x-www-form-urlencoded"],
      ["POST", "text/plain"],
      ["DELETE", undefined],
    ] as const) {
      const headers: Record<string, string> = {
        "x-test-user": user,
        origin: "https://work.tyldum.app",
        "sec-fetch-site": "same-site",
      };

      if (contentType !== undefined) {
        headers["content-type"] = contentType;
      }

      const response = await app.request("https://tyldum.app/api/todo/1", { method, headers });

      expect(response.status, `${method} ${contentType}`).toBe(403);
    }
  });

  test("the same origin is let through", async () => {
    const response = await app.request("https://tyldum.app/api/todo/1", {
      method: "DELETE",
      headers: { "x-test-user": newUser(), origin: "https://tyldum.app" },
    });

    expect(response.status).toBe(404);
  });
});

describe("AI credits", () => {
  test("the AI Gateway balance and what has been used, in dollars", async () => {
    const response = await call(newUser(), "GET", "/api/ai/credits");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ credits: { balance: 14.5, used: 0.5 } });
  });
});

describe("assets", () => {
  test("can be created, listed, renamed and deleted", async () => {
    const user = newUser();

    const created = await call(user, "POST", "/api/budget/assets", {
      name: "  Huset  ",
      type: "property",
    });
    expect(created.status).toBe(201);
    const { asset } = (await created.json()) as { asset: { id: number; name: string } };
    expect(asset.name).toBe("Huset"); // trimmed

    expect(
      (
        await call(user, "PATCH", `/api/budget/assets/${asset.id}`, {
          name: "Hytta",
          type: "property",
        })
      ).status,
    ).toBe(204);

    const listed = (await (await call(user, "GET", "/api/budget/assets")).json()) as {
      assets: { name: string }[];
    };
    expect(listed.assets.map((a) => a.name)).toEqual(["Hytta"]);

    expect((await call(user, "DELETE", `/api/budget/assets/${asset.id}`)).status).toBe(204);
  });

  test("invalid input is a 422 naming the field, not a 500", async () => {
    const response = await call(newUser(), "POST", "/api/budget/assets", {
      name: "",
      type: "yacht",
    });

    expect(response.status).toBe(422);
    const body = (await response.json()) as { fields: Record<string, string[]> };
    expect(Object.keys(body.fields).sort()).toEqual(["name", "type"]);
  });

  test("another user's asset is a 404, the same as one that does not exist", async () => {
    const owner = newUser();
    const created = await call(owner, "POST", "/api/budget/assets", {
      name: "Huset",
      type: "property",
    });
    const { asset } = (await created.json()) as { asset: { id: number } };

    expect((await call(newUser(), "DELETE", `/api/budget/assets/${asset.id}`)).status).toBe(404);
    expect((await call(owner, "DELETE", "/api/budget/assets/999999")).status).toBe(404);
    expect((await call(owner, "DELETE", "/api/budget/assets/not-a-number")).status).toBe(404);
  });
});

describe("month values", () => {
  test("are saved and come back with the asset", async () => {
    const user = newUser();
    const created = await call(user, "POST", "/api/budget/assets", {
      name: "Konto",
      type: "bank_account",
    });
    const { asset } = (await created.json()) as { asset: { id: number } };

    const saved = await call(user, "PUT", "/api/budget/asset-values/2026/8", {
      values: [{ assetId: asset.id, ore: kr(25_000) }],
    });
    expect(saved.status).toBe(204);

    const listed = (await (await call(user, "GET", "/api/budget/assets")).json()) as {
      assets: { values: unknown[] }[];
    };
    expect(listed.assets[0]?.values).toEqual([{ year: 2026, month: 8, ore: kr(25_000) }]);
  });

  test("a month that does not exist is a 404", async () => {
    // ?month=99 once overflowed into a different year; here it never reaches the database.
    const response = await call(newUser(), "PUT", "/api/budget/asset-values/2026/13", {
      values: [],
    });

    expect(response.status).toBe(404);
  });

  test("fractions of an øre and negative amounts are refused", async () => {
    const response = await call(newUser(), "PUT", "/api/budget/asset-values/2026/8", {
      values: [
        { assetId: 1, ore: 10.5 },
        { assetId: 2, ore: -100 },
      ],
    });

    expect(response.status).toBe(422);
    const body = (await response.json()) as { fields: Record<string, string[]> };
    expect(Object.keys(body.fields).sort()).toEqual(["values.0.ore", "values.1.ore"]);
  });

  test("the same asset twice in one save is refused", async () => {
    const response = await call(newUser(), "PUT", "/api/budget/asset-values/2026/8", {
      values: [
        { assetId: 1, ore: 100 },
        { assetId: 1, ore: 200 },
      ],
    });

    expect(response.status).toBe(422);
  });
});

describe("finances", () => {
  test("a month's cash flow is saved and listed", async () => {
    const user = newUser();

    const saved = await call(user, "PUT", "/api/budget/finances/2026/8", {
      incomeOre: kr(50_000),
      spendingOre: kr(32_000),
    });
    expect(saved.status).toBe(200);

    const listed = (await (await call(user, "GET", "/api/budget/finances")).json()) as {
      finances: unknown[];
    };
    expect(listed.finances).toEqual([
      { year: 2026, month: 8, incomeOre: kr(50_000), spendingOre: kr(32_000) },
    ]);
  });

  test("both amounts are required", async () => {
    const response = await call(newUser(), "PUT", "/api/budget/finances/2026/8", {
      incomeOre: 100,
    });

    expect(response.status).toBe(422);
  });
});
