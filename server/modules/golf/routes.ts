import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { bagInput, profileInput } from "../../../src/modules/golf/contract.js";
import { sortBag } from "../../../src/modules/golf/domain/bag.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, json } from "../../http.js";
import { golfProfiles } from "./schema.js";

type Dependencies = { database: () => Database };

const columns = { handicap: golfProfiles.handicap, mainFault: golfProfiles.mainFault };

/**
 * The golf module's routes, mounted at /api/golf behind the session check. Only the
 * profile and the bag live in the database; the drills and the fault finder ship with the
 * SPA.
 */
export function golfRoutes({ database }: Dependencies) {
  return (
    new Hono<AppEnv>()
      // A user who has never saved one gets an empty profile rather than a 404.
      .get("/profile", async (c) => {
        const [profile] = await database()
          .select(columns)
          .from(golfProfiles)
          .where(eq(golfProfiles.userId, c.get("userId")));

        return c.json({ profile: profile ?? { handicap: null, mainFault: null } });
      })

      .put("/profile", json(profileInput), async (c) => {
        const input = c.req.valid("json");
        const [profile] = await database()
          .insert(golfProfiles)
          .values({ userId: c.get("userId"), ...input })
          .onConflictDoUpdate({ target: golfProfiles.userId, set: input })
          .returning(columns);

        return c.json({ profile: profile! });
      })

      // Null until the first save: the page shows the default bag in the language showing.
      .get("/bag", async (c) => {
        const [row] = await database()
          .select({ bag: golfProfiles.bag })
          .from(golfProfiles)
          .where(eq(golfProfiles.userId, c.get("userId")));

        return c.json({ clubs: row?.bag ?? null });
      })

      .put("/bag", json(bagInput), async (c) => {
        const bag = sortBag(c.req.valid("json").clubs);
        const [row] = await database()
          .insert(golfProfiles)
          .values({ userId: c.get("userId"), bag })
          .onConflictDoUpdate({ target: golfProfiles.userId, set: { bag } })
          .returning({ bag: golfProfiles.bag });

        return c.json({ clubs: row!.bag! });
      })
  );
}
