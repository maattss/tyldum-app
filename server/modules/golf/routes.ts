import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { bagInput, profileInput, swingInput } from "../../../src/modules/golf/contract.js";
import { sortBag } from "../../../src/modules/golf/domain/bag.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json } from "../../http.js";
import { golfProfiles, golfSwings } from "./schema.js";

type Dependencies = { database: () => Database };

const columns = { handicap: golfProfiles.handicap, mainFault: golfProfiles.mainFault };

const swingColumns = {
  id: golfSwings.id,
  recordedOn: golfSwings.recordedOn,
  club: golfSwings.club,
  cameraAngle: golfSwings.cameraAngle,
  phases: golfSwings.phases,
  measurements: golfSwings.measurements,
  keyframes: golfSwings.keyframes,
  notes: golfSwings.notes,
  videoKey: golfSwings.videoKey,
};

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

      // Newest first; a few dozen at most, keyframes included.
      .get("/swings", async (c) => {
        const swings = await database()
          .select(swingColumns)
          .from(golfSwings)
          .where(eq(golfSwings.userId, c.get("userId")))
          .orderBy(desc(golfSwings.recordedOn), desc(golfSwings.id));

        return c.json({ swings });
      })

      .post("/swings", json(swingInput), async (c) => {
        const [swing] = await database()
          .insert(golfSwings)
          .values({ userId: c.get("userId"), ...c.req.valid("json") })
          .returning(swingColumns);

        return c.json({ swing: swing! }, 201);
      })

      .delete("/swings/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const deleted =
          id === null
            ? []
            : await database()
                .delete(golfSwings)
                .where(and(eq(golfSwings.id, id), eq(golfSwings.userId, c.get("userId"))))
                .returning({ id: golfSwings.id });

        return deleted.length === 0 ? c.json({ error: "not_found" }, 404) : c.body(null, 204);
      })
  );
}
