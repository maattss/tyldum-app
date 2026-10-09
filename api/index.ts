// Vercel type-checks this entry with its own settings, not tsconfig.server.json, so it
// needs Node's types (for process.env) named explicitly.
/// <reference types="node" />
import { handle } from "hono/vercel";
import { createApp } from "../server/app.js";
import { authenticateWith, authOrigins, createAuth } from "../server/auth.js";
import { getDatabase } from "../server/db/client.js";

/**
 * The one Vercel Function behind /api. vercel.json rewrites every /api/* path here and
 * Hono routes it on the original path.
 */
const secret = process.env.BETTER_AUTH_SECRET;

const app = secret
  ? (() => {
      const auth = createAuth({ database: getDatabase(), secret, ...authOrigins(process.env) });

      return createApp({
        database: getDatabase,
        authenticate: authenticateWith(auth),
        authHandler: (request) => auth.handler(request),
      });
    })()
  : // Fail closed: without a secret nobody can sign in and every data route answers 401.
    createApp({
      database: getDatabase,
      authenticate: async () => null,
      authHandler: async () => Response.json({ error: "auth_not_configured" }, { status: 503 }),
    });

const handler = handle(app);

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
