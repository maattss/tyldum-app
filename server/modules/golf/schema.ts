import { sql } from "drizzle-orm";
import {
  check,
  doublePrecision,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { Club } from "../../../src/modules/golf/domain/bag.js";
import { FAULT_IDS } from "../../../src/modules/golf/domain/kinds.js";

export const golfFaultEnum = pgEnum("golf_fault", FAULT_IDS);

/**
 * One row per user: what the golf pages tailor themselves to, and the bag. The drills and
 * the fault finder are typed data in the repo (src/modules/golf/content), not tables.
 */
export const golfProfiles = pgTable(
  "golf_profiles",
  {
    userId: text("user_id").primaryKey(),
    /** Handicap index; a plus handicap is negative. */
    handicap: doublePrecision("handicap"),
    mainFault: golfFaultEnum("main_fault"),
    /** The clubs, longest carry first; null until the first change, meaning the default bag. */
    bag: jsonb("bag").$type<Club[]>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      "golf_profiles_handicap",
      sql`${table.handicap} is null or ${table.handicap} between -10 and 54`,
    ),
  ],
);
