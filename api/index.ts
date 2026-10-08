import { handle } from "hono/vercel";
import { createApp } from "../server/app.js";
import { clerkAuthenticate } from "../server/auth.js";
import { getDatabase } from "../server/db/client.js";

/**
 * The one Vercel Function behind /api. vercel.json rewrites every /api/* path here and
 * Hono routes it on the original path.
 */
const handler = handle(createApp({ database: getDatabase, authenticate: clerkAuthenticate() }));

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
