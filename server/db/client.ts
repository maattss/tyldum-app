import { Pool } from "@neondatabase/serverless";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema.js";

/**
 * Any Drizzle Postgres database with this schema: Neon in production, PGlite in tests.
 *
 * Repositories take this type rather than importing a client, the way a .NET repository
 * takes a DbContext from the container instead of newing one up.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

let database: Database | undefined;

/**
 * The production database, created on first use rather than at import time.
 *
 * Lazy so that importing the module never throws when DATABASE_URL is missing, and so a
 * warm function instance reuses one pool across requests. The WebSocket Pool driver,
 * unlike Neon's HTTP one, supports interactive transactions, which saving a month needs.
 * attachDatabasePool lets Vercel close idle connections before an instance is frozen.
 */
export function getDatabase(): Database {
  if (database === undefined) {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }

    const pool = new Pool({ connectionString });
    attachDatabasePool(pool);
    database = drizzle({ client: pool, schema });
  }

  return database;
}
