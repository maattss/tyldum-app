import type { LanguageModel } from "ai";
import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import type { Database } from "./db/database.js";
import type { AppEnv } from "./http.js";
import type { PriceProvider, RateProvider } from "./modules/budget/integrations/market.js";
import type { IndexRow } from "./modules/budget/integrations/ssb.js";
import type { VehicleLookup } from "./modules/budget/integrations/vegvesen.js";
import { babyRoutes } from "./modules/baby/routes.js";
import { saveHousePriceIndex } from "./modules/budget/repositories/estimators.js";
import { refreshMarket } from "./modules/budget/repositories/market.js";
import { budgetRoutes } from "./modules/budget/routes.js";
import { golfRoutes } from "./modules/golf/routes.js";
import { todoRoutes } from "./modules/todo/routes.js";
import { trainingRoutes } from "./modules/training/routes.js";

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
  /** Statens vegvesen's register; null when no API key is configured. */
  lookupVehicle: VehicleLookup | null;
  /** SSB's house price index, fetched whole. */
  fetchHousePriceIndex: () => Promise<IndexRow[]>;
  /** Share and fund closes (Yahoo in production). */
  prices: PriceProvider;
  /** Currency rates (Norges Bank in production). */
  rates: RateProvider;
  /** Vercel sends this as a Bearer token to cron routes; null disables them. */
  cronSecret: string | null;
  /** The model behind the training module's AI: AI Gateway in production, a fake in tests. */
  trainingModel: LanguageModel;
  /** The golf swing coach's model, likewise. */
  golfModel: LanguageModel;
  /** What is left of the AI Gateway credits, in US dollars. */
  aiCredits: () => Promise<AiCredits>;
  /**
   * Run work after the response has gone, such as updating the coach's memory: Vercel's
   * waitUntil in production; tests drop it or await it.
   */
  defer: (task: () => Promise<void>) => void;
};

export type AiCredits = { balance: number; used: number };

/**
 * The whole API as one Hono app, served by the single function in api/index.ts.
 *
 * Dependencies are passed in rather than imported, so tests can run the real routes
 * against PGlite and a fake sign-in, with no HTTP server.
 *
 * Routes are chained so the app's type carries every route's input and output, which the
 * SPA's typed client (hono/client) reads instead of a hand-written API layer.
 */
export function createApp({
  database,
  authenticate,
  authHandler,
  lookupVehicle,
  fetchHousePriceIndex,
  prices,
  rates,
  cronSecret,
  trainingModel,
  golfModel,
  aiCredits,
  defer,
}: Dependencies) {
  return (
    new Hono<AppEnv>()
      .basePath("/api")

      // Anything a route did not expect: logged, and answered as JSON like every other
      // error, rather than Hono's plain-text 500.
      .onError((error, c) => {
        // A refusal Hono raises on purpose (the CSRF check's 403) answers as it says.
        if (error instanceof HTTPException) {
          return error.getResponse();
        }

        console.error("Unhandled API error:", error);

        return c.json({ error: "internal" }, 500);
      })

      // Nothing the API answers is for a cache: every response is one user's data or
      // session, so neither the browser nor anything in between may keep a copy. A route
      // that says otherwise keeps its own (the exercise animations, the same for a year).
      .use(async (c, next) => {
        await next();

        if (!c.res.headers.has("cache-control")) {
          c.header("Cache-Control", "no-store");
        }
      })

      // A form or a no-CORS fetch from another origin is refused. That includes sibling
      // sites such as work.tyldum.app, which count as the same site for SameSite=Lax
      // cookies. JSON from another origin needs a CORS preflight, which this API never
      // grants.
      .use(csrf())

      // Signing in happens here, so these are the only routes without a session check.
      // Registered first: Hono runs matching handlers in order, and this one answers.
      .on(["GET", "POST"], "/auth/*", (c) => authHandler(c.req.raw))

      // Daily refresh of SSB's index, called by Vercel Cron rather than a user, so it is
      // authenticated by the shared CRON_SECRET instead of a session.
      .get("/cron/house-price-index", async (c) => {
        if (cronSecret === null || c.req.header("authorization") !== `Bearer ${cronSecret}`) {
          return c.json({ error: "unauthenticated" }, 401);
        }

        const rows = await fetchHousePriceIndex();
        await saveHousePriceIndex(database(), rows);

        return c.json({ quarters: rows.length });
      })

      // Weekday evenings, after New York closes: the day's closes and rates for every
      // instrument somebody holds.
      .get("/cron/market-prices", async (c) => {
        if (cronSecret === null || c.req.header("authorization") !== `Bearer ${cronSecret}`) {
          return c.json({ error: "unauthenticated" }, 401);
        }

        const result = await refreshMarket(database(), prices, rates);
        // A failure Vercel shows: something was held, and nothing at all could be stored.
        const nothingStored = result.failed.length > 0 && result.closes === 0 && result.rates === 0;

        return c.json(result, nothingStored ? 500 : 200);
      })

      // Every other route needs a signed-in user.
      .use(async (c, next) => {
        const userId = await authenticate(c.req.raw);

        if (userId === null) {
          return c.json({ error: "unauthenticated" }, 401);
        }

        c.set("userId", userId);
        await next();
      })

      .route("/budget", budgetRoutes({ database, lookupVehicle, prices, rates }))
      .route("/training", trainingRoutes({ database, model: trainingModel, defer }))
      .route("/golf", golfRoutes({ database, model: golfModel }))
      .route("/todo", todoRoutes({ database }))
      .route("/baby", babyRoutes({ database }))

      // The AI Gateway balance, for the account page. A failed lookup is a 502, not a
      // crash: the page says it could not be fetched.
      .get("/ai/credits", async (c) => {
        try {
          return c.json({ credits: await aiCredits() });
        } catch (error) {
          console.error("AI Gateway credits lookup failed:", error);

          return c.json({ error: "credits_unavailable" }, 502);
        }
      })
  );
}

export type AppType = ReturnType<typeof createApp>;
