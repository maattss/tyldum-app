import { date, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * One row per user: the due date the countdown counts to. It moves now and then (a scan
 * can change it), so it is data rather than a constant; everything else on the page is
 * worked out from it.
 */
export const pregnancies = pgTable("pregnancies", {
  userId: text("user_id").primaryKey(),
  dueDate: date("due_date", { mode: "string" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
