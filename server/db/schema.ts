/**
 * Every module's tables, as one schema for Drizzle's typed queries.
 *
 * Each module owns its tables in `server/modules/<module>/schema.ts`; this file only
 * gathers them. Better Auth's tables stay apart in auth-schema.ts.
 */
export * from "../modules/budget/schema.js";
export * from "../modules/training/schema.js";
export * from "../modules/golf/schema.js";
export * from "../modules/todo/schema.js";
export * from "../modules/baby/schema.js";
