import { and, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { type Todo, todoInput, todoUpdate } from "../../../src/modules/todo/contract.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json } from "../../http.js";
import { todos } from "./schema.js";

type Dependencies = { database: () => Database };

const columns = {
  id: todos.id,
  text: todos.text,
  doneAt: todos.doneAt,
  createdAt: todos.createdAt,
};

const toTodo = (row: { id: number; text: string; doneAt: Date | null; createdAt: Date }): Todo => ({
  id: row.id,
  text: row.text,
  doneAt: row.doneAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

/** The to-do list's routes, mounted at /api/todo behind the session check. */
export function todoRoutes({ database }: Dependencies) {
  return (
    new Hono<AppEnv>()
      // Open ones first, newest at the top; then the done ones, latest ticked off first.
      .get("/", async (c) => {
        const rows = await database()
          .select(columns)
          .from(todos)
          .where(eq(todos.userId, c.get("userId")))
          .orderBy(sql`${todos.doneAt} is not null`, desc(todos.doneAt), desc(todos.id));

        return c.json({ todos: rows.map(toTodo) });
      })

      .post("/", json(todoInput), async (c) => {
        const [row] = await database()
          .insert(todos)
          .values({ userId: c.get("userId"), text: c.req.valid("json").text })
          .returning(columns);

        return c.json({ todo: toTodo(row!) }, 201);
      })

      .patch("/:id", json(todoUpdate), async (c) => {
        const id = idFrom(c.req.param("id"));
        const { text, done } = c.req.valid("json");
        const [row] =
          id === null
            ? []
            : await database()
                .update(todos)
                .set({
                  ...(text === undefined ? {} : { text }),
                  // Ticking off an already-done one keeps when it was first done.
                  ...(done === undefined
                    ? {}
                    : { doneAt: done ? sql`coalesce(${todos.doneAt}, now())` : null }),
                })
                .where(and(eq(todos.id, id), eq(todos.userId, c.get("userId"))))
                .returning(columns);

        return row ? c.json({ todo: toTodo(row) }) : c.json({ error: "not_found" }, 404);
      })

      .delete("/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const deleted =
          id === null
            ? []
            : await database()
                .delete(todos)
                .where(and(eq(todos.id, id), eq(todos.userId, c.get("userId"))))
                .returning({ id: todos.id });

        return deleted.length > 0 ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })
  );
}
