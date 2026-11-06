import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { authUsers } from "../db/auth-schema.js";
import type { Database } from "../db/database.js";
import * as schema from "../db/schema.js";

/**
 * A real, empty Postgres running in-process (PGlite, Postgres compiled to WebAssembly),
 * migrated with the same SQL files production runs.
 *
 * Real Postgres rather than a lookalike, so the unique and check constraints, ON CONFLICT
 * upserts and the enum behave exactly as they will on Neon.
 */
export async function createTestDatabase(): Promise<Database> {
  const db = drizzle({ client: new PGlite(), schema });

  await migrate(db, { migrationsFolder: new URL("../db/migrations", import.meta.url).pathname });

  return db;
}

/**
 * A user to own test rows, since every table's user_id references auth_users: a row for
 * the id, as sign-up would have made it, or nothing if it is there already.
 */
export async function ensureTestUser(db: Database, id: string): Promise<void> {
  await db
    .insert(authUsers)
    .values({ id, name: "Test", email: `${id}@tyldum.test` })
    .onConflictDoNothing();
}
