import { text, timestamp } from "drizzle-orm/pg-core";
import { authUsers } from "./auth-schema.js";

/** Created and updated times, kept by the database and Drizzle. */
export const timestamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/**
 * The owner of a row: the Better Auth user id. Every query filters on it, and deleting the
 * user deletes what they own.
 */
export const owner = () =>
  text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" });
