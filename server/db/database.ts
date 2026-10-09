import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema.js";

/**
 * Any Drizzle Postgres database with this schema: Neon in production, PGlite in tests.
 *
 * Repositories take this type rather than importing a client, the way a .NET repository
 * takes a DbContext from the container instead of newing one up. It lives apart from
 * client.ts so the SPA, which imports the API's types, never pulls in Node-only code.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
