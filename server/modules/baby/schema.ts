import { date, pgTable } from "drizzle-orm/pg-core";
import { owner, timestamps } from "../../db/columns.js";

/**
 * One row per user: the due date the countdown counts to. It moves now and then (a scan
 * can change it), so it is data rather than a constant; everything else on the page is
 * worked out from it.
 */
export const pregnancies = pgTable("pregnancies", {
  userId: owner().primaryKey(),
  dueDate: date("due_date", { mode: "string" }).notNull(),
  ...timestamps(),
});
