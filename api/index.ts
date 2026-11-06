// Vercel type-checks this entry with its own settings, not tsconfig.server.json, so it
// needs Node's types (for process.env) named explicitly.
/// <reference types="node" />
import { waitUntil } from "@vercel/functions";
import { gateway } from "ai";
import { handle } from "hono/vercel";
import { createApp } from "../server/app.js";
import { authenticateWith, authOrigins, createAuth } from "../server/auth.js";
import { getDatabase } from "../server/db/client.js";
import { norgesBankRates, yahooPrices } from "../server/modules/budget/integrations/market.js";
import { fetchHousePriceIndex } from "../server/modules/budget/integrations/ssb.js";
import { vegvesenLookup } from "../server/modules/budget/integrations/vegvesen.js";
import { GOLF_MODEL } from "../server/modules/golf/ai.js";
import { TRAINING_MODEL } from "../server/modules/training/ai/prompts.js";
import { metWeather } from "../server/modules/weather/met.js";

/**
 * The one Vercel Function behind /api. vercel.json rewrites every /api/* path here and
 * Hono routes it on the original path.
 */
const secret = process.env.BETTER_AUTH_SECRET;
const vegvesenKey = process.env.VEGVESEN_API_KEY;

const integrations = {
  lookupVehicle: vegvesenKey ? vegvesenLookup(vegvesenKey) : null,
  fetchHousePriceIndex: () => fetchHousePriceIndex(),
  prices: yahooPrices(),
  rates: norgesBankRates(),
  cronSecret: process.env.CRON_SECRET ?? null,
  weather: metWeather(),
  // A plain "provider/model" string goes through Vercel AI Gateway, which the function
  // authenticates to with its OIDC token, so there is no provider key to keep.
  trainingModel: TRAINING_MODEL,
  golfModel: GOLF_MODEL,
  // The function stays alive until the task is done, after the response has gone.
  defer: (task: () => Promise<void>) => waitUntil(task()),
  aiCredits: async () => {
    const { balance, totalUsed } = await gateway.getCredits();

    return { balance: Number(balance), used: Number(totalUsed) };
  },
};

// Without a secret nobody could sign in, so the function refuses to start at all.
if (!secret) {
  throw new Error("BETTER_AUTH_SECRET must be set");
}

const auth = createAuth({ database: getDatabase(), secret, ...authOrigins(process.env) });
const app = createApp({
  database: getDatabase,
  authenticate: authenticateWith(auth),
  authHandler: (request) => auth.handler(request),
  ...integrations,
});

const handler = handle(app);

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
