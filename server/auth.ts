import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Authenticate } from "./app.js";
import {
  authAccounts,
  authPasskeys,
  authRateLimits,
  authSessions,
  authUsers,
  authVerifications,
} from "./db/auth-schema.js";
import type { Database } from "./db/database.js";

type AuthEnv = {
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  BETTER_AUTH_URL?: string;
};

/**
 * The address the app is served from, and every origin allowed to send it requests.
 *
 * Better Auth refuses requests from any other origin (its CSRF protection), and a passkey
 * belongs to exactly one domain, so production has one canonical address
 * (BETTER_AUTH_URL; other aliases redirect to it in vercel.json). A preview is reached
 * both by its deployment URL and by its branch URL, so both are trusted.
 */
export function authOrigins(env: AuthEnv): { baseURL: string; trustedOrigins: string[] } {
  if (env.VERCEL_ENV === "production") {
    if (!env.BETTER_AUTH_URL) {
      throw new Error("BETTER_AUTH_URL must be set in production");
    }

    return { baseURL: env.BETTER_AUTH_URL, trustedOrigins: [env.BETTER_AUTH_URL] };
  }

  if (env.VERCEL_ENV === "preview") {
    const hosts = [env.VERCEL_BRANCH_URL, env.VERCEL_URL].filter((host) => host !== undefined);
    const origins = hosts.map((host) => `https://${host}`);
    const baseURL = origins[0];

    if (baseURL === undefined) {
      throw new Error("A preview deployment has no VERCEL_URL");
    }

    return { baseURL, trustedOrigins: origins };
  }

  const baseURL = env.BETTER_AUTH_URL ?? "http://localhost:5299";

  return { baseURL, trustedOrigins: [baseURL] };
}

type AuthOptions = {
  database: Database;
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  /** Only the create-user script turns this on; the deployed app never allows sign-up. */
  allowSignUp?: boolean;
};

/**
 * Better Auth for tyldum.app: email and password plus passkeys, users and sessions in our own
 * Postgres. There is no sign-up page; the one account is created by
 * scripts/create-user.ts, and with disableSignUp the endpoint refuses everyone else.
 */
export function createAuth({
  database,
  secret,
  baseURL,
  trustedOrigins,
  allowSignUp = false,
}: AuthOptions) {
  return betterAuth({
    appName: "tyldum.app",
    secret,
    baseURL,
    basePath: "/api/auth",
    trustedOrigins,
    database: drizzleAdapter(database, {
      provider: "pg",
      schema: {
        user: authUsers,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
        passkey: authPasskeys,
        rateLimit: authRateLimits,
      },
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !allowSignUp,
      minPasswordLength: 12,
    },
    // Counted in the database: function instances share nothing in memory.
    rateLimit: { enabled: true, storage: "database" },
    // The session in a signed cookie for five minutes, so a request is not a database read
    // before it does anything (the slow part on a cold Neon compute). The cost: a session
    // signed out on another device keeps working here for up to five minutes.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
    // Set explicitly because Better Auth switches its origin and CSRF checks off when it
    // detects a test runner, which would let the tests pass without the protection that
    // production has. With this, tests exercise exactly what is deployed.
    advanced: { disableOriginCheck: false, disableCSRFCheck: false },
    plugins: [passkey({ rpID: new URL(baseURL).hostname, rpName: "tyldum.app", origin: baseURL })],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** The signed-in user's id from the session cookie, or null. */
export function authenticateWith(auth: Auth): Authenticate {
  return async (request) => {
    const session = await auth.api.getSession({ headers: request.headers });

    return session?.user.id ?? null;
  };
}
