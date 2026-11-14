import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { dueDateInput, type Pregnancy } from "../../../src/modules/baby/contract.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, json } from "../../http.js";
import { pregnancies } from "./schema.js";

type Dependencies = { database: () => Database };

/** The countdown's routes, mounted at /api/baby behind the session check. */
export function babyRoutes({ database }: Dependencies) {
  return (
    new Hono<AppEnv>()
      .get("/", async (c) => {
        const [row] = await database()
          .select({ dueDate: pregnancies.dueDate })
          .from(pregnancies)
          .where(eq(pregnancies.userId, c.get("userId")));

        return c.json({ dueDate: row?.dueDate ?? null } satisfies Pregnancy);
      })

      // Set or move the due date.
      .put("/", json(dueDateInput), async (c) => {
        const { dueDate } = c.req.valid("json");

        await database()
          .insert(pregnancies)
          .values({ userId: c.get("userId"), dueDate })
          .onConflictDoUpdate({ target: pregnancies.userId, set: { dueDate } });

        return c.json({ dueDate } satisfies Pregnancy);
      })

      // Remove the due date, and with it the countdown.
      .delete("/", async (c) => {
        await database()
          .delete(pregnancies)
          .where(eq(pregnancies.userId, c.get("userId")));

        return c.json({ dueDate: null } satisfies Pregnancy);
      })
  );
}
