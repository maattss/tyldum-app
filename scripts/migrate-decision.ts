export type MigrationDecision = { migrate: true } | { migrate: false; reason: string };

type BuildEnv = {
  VERCEL_ENV?: string;
  DATABASE_URL?: string;
  DATABASE_URL_UNPOOLED?: string;
  PRODUCTION_DATABASE_HOST?: string;
};

/**
 * Whether a Vercel build may run migrations against the database it was given.
 *
 * Production always migrates. A preview migrates only when it can prove its database is
 * not production's: with Neon preview branching on, each preview gets its own branch and
 * a different host. If branching is off or misconfigured, a preview receives production's
 * DATABASE_URL, and migrating would apply an unmerged branch's schema to live data, so it
 * skips instead. Local and development builds never migrate on their own.
 */
export function migrationDecision(env: BuildEnv): MigrationDecision {
  if (env.VERCEL_ENV === "production") {
    return { migrate: true };
  }

  if (env.VERCEL_ENV !== "preview") {
    return {
      migrate: false,
      reason: `not a Vercel build (VERCEL_ENV=${env.VERCEL_ENV ?? "unset"})`,
    };
  }

  const url = env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL;

  if (!url) {
    return { migrate: false, reason: "no DATABASE_URL in this preview" };
  }

  if (!env.PRODUCTION_DATABASE_HOST) {
    return {
      migrate: false,
      reason:
        "PRODUCTION_DATABASE_HOST is not set, so this database cannot be told apart from production",
    };
  }

  if (new URL(url).hostname === env.PRODUCTION_DATABASE_HOST) {
    return {
      migrate: false,
      reason: "this preview is using the production database; turn on Neon preview branching",
    };
  }

  return { migrate: true };
}
