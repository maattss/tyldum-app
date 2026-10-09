import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import type { z } from "zod";
import {
  assetInput,
  cashFlowInput,
  monthValuesInput,
  type ValidationErrorBody,
} from "../src/lib/api/contract.js";
import { isRealMonth, type YearMonth } from "../src/lib/domain/year-month.js";
import type { Database } from "./db/database.js";
import {
  createAsset,
  deleteAsset,
  listPortfolio,
  saveMonthValues,
  updateAsset,
} from "./repositories/assets.js";
import { listFinances, saveFinance } from "./repositories/finances.js";

/**
 * Resolve the signed-in user's id from a request, or null if there is none.
 *
 * A plain function type so the app receives it as a dependency: production passes the
 * Better Auth session check from auth.ts, tests can pass a fake that reads a header.
 */
export type Authenticate = (request: Request) => Promise<string | null>;

type Dependencies = {
  database: () => Database;
  authenticate: Authenticate;
  /** Better Auth's own endpoints (sign-in, sign-out, passkeys) under /api/auth/*. */
  authHandler: (request: Request) => Promise<Response>;
};

type Env = { Variables: { userId: string } };

/**
 * Validate a JSON body, answering 422 with per-field messages when it does not fit.
 */
const json = <Schema extends z.ZodType>(schema: Schema) =>
  zValidator("json", schema, (result, c) => {
    // `"error" in result` rather than `!result.success`: Vercel type-checks this file
    // without strictNullChecks, where the discriminated union does not narrow.
    if ("error" in result && result.error) {
      const fields: Record<string, string[]> = {};

      for (const issue of result.error.issues) {
        const path = issue.path.join(".") || "_";
        (fields[path] ??= []).push(issue.message);
      }

      return c.json({ error: "invalid", fields } satisfies ValidationErrorBody, 422);
    }
  });

/** A year and month from the path, or null if they do not name a real month. */
function monthFrom(params: { year: string; month: string }): YearMonth | null {
  const at = { year: Number(params.year), month: Number(params.month) };

  return isRealMonth(at) ? at : null;
}

/** A positive integer id from the path, or null. */
function idFrom(param: string): number | null {
  const id = Number(param);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * The whole API as one Hono app, served by the single function in api/index.ts.
 *
 * Dependencies are passed in rather than imported, so tests can run the real routes
 * against PGlite and a fake sign-in, with no HTTP server.
 *
 * Routes are chained so the app's type carries every route's input and output, which the
 * SPA's typed client (hono/client) reads instead of a hand-written API layer.
 */
export function createApp({ database, authenticate, authHandler }: Dependencies) {
  return (
    new Hono<Env>()
      .basePath("/api")

      // Signing in happens here, so these are the only routes without a session check.
      // Registered first: Hono runs matching handlers in order, and this one answers.
      .on(["GET", "POST"], "/auth/*", (c) => authHandler(c.req.raw))

      // Every other route needs a signed-in user.
      .use(async (c, next) => {
        const userId = await authenticate(c.req.raw);

        if (userId === null) {
          return c.json({ error: "unauthenticated" }, 401);
        }

        c.set("userId", userId);
        await next();
      })

      .get("/finances", async (c) => {
        return c.json({ finances: await listFinances(database(), c.get("userId")) });
      })

      .put("/finances/:year/:month", json(cashFlowInput), async (c) => {
        const at = monthFrom(c.req.param());

        if (at === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const finance = await saveFinance(database(), c.get("userId"), at, c.req.valid("json"));

        return c.json({ finance });
      })

      .get("/assets", async (c) => {
        return c.json({ assets: await listPortfolio(database(), c.get("userId")) });
      })

      .post("/assets", json(assetInput), async (c) => {
        const asset = await createAsset(database(), c.get("userId"), c.req.valid("json"));

        return c.json({ asset }, 201);
      })

      .patch("/assets/:id", json(assetInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const updated =
          id !== null && (await updateAsset(database(), c.get("userId"), id, c.req.valid("json")));

        return updated ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      .delete("/assets/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const deleted = id !== null && (await deleteAsset(database(), c.get("userId"), id));

        return deleted ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      .put("/asset-values/:year/:month", json(monthValuesInput), async (c) => {
        const at = monthFrom(c.req.param());

        if (at === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const result = await saveMonthValues(
          database(),
          c.get("userId"),
          at,
          c.req.valid("json").values,
        );

        return result === "saved" ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })
  );
}

export type AppType = ReturnType<typeof createApp>;
