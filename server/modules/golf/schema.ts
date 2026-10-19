import { sql } from "drizzle-orm";
import {
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import type { SwingCoaching, SwingInput } from "../../../src/modules/golf/contract.js";
import type { Club } from "../../../src/modules/golf/domain/bag.js";
import { FAULT_IDS } from "../../../src/modules/golf/domain/kinds.js";
import { CAMERA_ANGLES } from "../../../src/modules/golf/domain/swing.js";

export const golfFaultEnum = pgEnum("golf_fault", FAULT_IDS);
export const golfCameraAngleEnum = pgEnum("golf_camera_angle", CAMERA_ANGLES);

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

/**
 * What was read from a swing video: its phases, measurements and four small keyframes.
 * The video itself stays on the phone that recorded it (IndexedDB), found again there by
 * `video_key`.
 */
export const golfSwings = pgTable(
  "golf_swings",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    recordedOn: date("recorded_on").notNull(),
    club: varchar("club", { length: 60 }),
    cameraAngle: golfCameraAngleEnum("camera_angle").notNull(),
    phases: jsonb("phases").$type<SwingInput["phases"]>().notNull(),
    measurements: jsonb("measurements").$type<SwingInput["measurements"]>().notNull(),
    keyframes: jsonb("keyframes").$type<SwingInput["keyframes"]>().notNull(),
    notes: text("notes").notNull().default(""),
    videoKey: varchar("video_key", { length: 64 }),
    /** The swing coach's reading, null until asked; asked again, it is replaced. */
    coaching: jsonb("coaching").$type<SwingCoaching>(),
    coachedAt: timestamp("coached_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("golf_swings_user_id").on(table.userId, table.recordedOn)],
);
