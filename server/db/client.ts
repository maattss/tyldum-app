import { Pool } from "@neondatabase/serverless";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { Database } from "./database.js";
import * as schema from "./schema.js";
import { databaseUrl } from "./url.js";

let database: Database | undefined;

/**
 * The production database, created on first use rather than at import time.
 *
 * Lazy so that importing the module never throws when no database is configured, and so a
 * warm function instance reuses one pool across requests. The WebSocket Pool driver,
 * unlike Neon's HTTP one, supports interactive transactions, which saving a month needs.
 * attachDatabasePool lets Vercel close idle connections before an instance is frozen.
 */
export function getDatabase(): Database {
  if (database === undefined) {
    const connectionString = databaseUrl(process.env);

    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }

    const pool = new Pool({ connectionString });
    attachDatabasePool(pool);
    database = drizzle({ client: pool, schema });
  }

  return database;
}
