import type { LanguageModel } from "ai";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import {
  bagInput,
  coachSwingInput,
  profileInput,
  swingInput,
} from "../../../src/modules/golf/contract.js";
import { sortBag } from "../../../src/modules/golf/domain/bag.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json } from "../../http.js";
import { coachSwing } from "./ai.js";
import { golfProfiles, golfSwings } from "./schema.js";
import { ownedRow, deleteOwned } from "../../db/owned.js";

type Dependencies = {
  database: () => Database;
  /** The swing coach's model: AI Gateway in production, a fake in tests. */
  model: LanguageModel;
};

const columns = { handicap: golfProfiles.handicap, mainFault: golfProfiles.mainFault };

/** A swing in the list: everything but its keyframes, which are up to ~320 kB each. */
const swingListColumns = {
  id: golfSwings.id,
  recordedOn: golfSwings.recordedOn,
  club: golfSwings.club,
  cameraAngle: golfSwings.cameraAngle,
  phases: golfSwings.phases,
  measurements: golfSwings.measurements,
  notes: golfSwings.notes,
  videoKey: golfSwings.videoKey,
  coaching: golfSwings.coaching,
  coachedAt: golfSwings.coachedAt,
};

const swingColumns = { ...swingListColumns, keyframes: golfSwings.keyframes };

/**
 * The golf module's routes, mounted at /api/golf behind the session check. Only the
 * profile and the bag live in the database; the drills and the fault finder ship with the
 * SPA.
 */
export function golfRoutes({ database, model }: Dependencies) {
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

      // Newest first, without keyframes: with them, around 14 swings would pass Vercel's
      // 4.5 MB answer. Each swing's keyframes come with it alone, below.
      .get("/swings", async (c) => {
        const swings = await database()
          .select(swingListColumns)
          .from(golfSwings)
          .where(eq(golfSwings.userId, c.get("userId")))
          .orderBy(desc(golfSwings.recordedOn), desc(golfSwings.id));

        return c.json({ swings });
      })

      .get("/swings/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const [swing] =
          id === null
            ? []
            : await database()
                .select(swingColumns)
                .from(golfSwings)
                .where(ownedRow(golfSwings, c.get("userId"), id));

        return swing === undefined ? c.json({ error: "not_found" }, 404) : c.json({ swing });
      })

      .post("/swings", json(swingInput), async (c) => {
        const [swing] = await database()
          .insert(golfSwings)
          .values({ userId: c.get("userId"), ...c.req.valid("json") })
          .returning(swingColumns);

        return c.json({ swing: swing! }, 201);
      })

      // The swing coach reads a saved swing: its numbers and keyframes, with the profile.
      // Asked again, the new reading replaces the old one.
      .post("/swings/:id/coach", json(coachSwingInput), async (c) => {
        const db = database();
        const userId = c.get("userId");
        const id = idFrom(c.req.param("id"));
        const [swing] =
          id === null
            ? []
            : await db
                .select(swingColumns)
                .from(golfSwings)
                .where(ownedRow(golfSwings, userId, id));

        if (swing === undefined) {
          return c.json({ error: "not_found" }, 404);
        }

        const [profile] = await db
          .select(columns)
          .from(golfProfiles)
          .where(eq(golfProfiles.userId, userId));

        let coaching;

        try {
          coaching = await coachSwing(
            model,
            swing,
            profile ?? { handicap: null, mainFault: null },
            c.req.valid("json").locale,
          );
        } catch (error) {
          console.error("Swing coach failed:", error);

          return c.json({ error: "ai_failed" }, 502);
        }

        const [saved] = await db
          .update(golfSwings)
          .set({ coaching, coachedAt: new Date() })
          .where(eq(golfSwings.id, swing.id))
          .returning(swingColumns);

        return c.json({ swing: saved! });
      })

      .delete("/swings/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const deleted =
          id !== null && (await deleteOwned(database(), golfSwings, c.get("userId"), id));

        return deleted ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })
  );
}
