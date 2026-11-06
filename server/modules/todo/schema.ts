import { index, integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { MAX_TODO_LENGTH } from "../../../src/modules/todo/contract.js";
import { owner, timestamps } from "../../db/columns.js";

/** Things to remember to do: no due dates, just open or done. */
export const todos = pgTable(
  "todos",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: owner(),
    text: varchar("text", { length: MAX_TODO_LENGTH }).notNull(),
    /** When it was ticked off; null while it is open. */
    doneAt: timestamp("done_at", { withTimezone: true }),
    ...timestamps(),
  },
  (table) => [index("todos_user").on(table.userId)],
);
