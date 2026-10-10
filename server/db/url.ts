type DatabaseEnv = {
  DATABASE_URL?: string;
  DATABASE_URL_UNPOOLED?: string;
  DEVELOPMENT_DATABASE_URL?: string;
};

/**
 * The connection string for this environment, pooled for the app or direct for migrations.
 *
 * Neon's Vercel integration gives Production, Preview and Development one shared
 * DATABASE_URL (a preview's is swapped for its own branch at deploy time), so local
 * development gets its own branch through DEVELOPMENT_DATABASE_URL, which exists only in
 * Vercel's Development environment. That one is pooled; Neon names a branch's direct
 * host the same without "-pooler", and migrations need the direct one, because DDL
 * through the pooler (PgBouncer in transaction mode) can fail on session-level settings
 * drizzle-kit relies on.
 */
export function databaseUrl(env: DatabaseEnv, { direct = false } = {}): string | undefined {
  if (env.DEVELOPMENT_DATABASE_URL) {
    if (!direct) {
      return env.DEVELOPMENT_DATABASE_URL;
    }

    const url = new URL(env.DEVELOPMENT_DATABASE_URL);
    url.hostname = url.hostname.replace("-pooler.", ".");

    return url.toString();
  }

  return direct ? (env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL) : env.DATABASE_URL;
}
