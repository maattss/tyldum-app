import { index, integer, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { MAX_TODO_LENGTH } from "../../../src/modules/todo/contract.js";

/** Things to remember to do: no due dates, just open or done. */
export const todos = pgTable(
  "todos",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    text: varchar("text", { length: MAX_TODO_LENGTH }).notNull(),
    /** When it was ticked off; null while it is open. */
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("todos_user").on(table.userId)],
);
