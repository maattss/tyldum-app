import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";
import { ASSET_TYPES } from "../../src/lib/domain/asset-type.js";

/**
 * Money columns hold integer øre. `mode: "number"` reads them as JS numbers, exact up to
 * 2^53 øre (about 90 trillion kr); the default "bigint" mode would hand back BigInts that
 * JSON.stringify refuses to serialise.
 */
const ore = (name: string) => bigint(name, { mode: "number" });

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** Database-level copy of AssetType, so a bad string cannot be stored even by hand. */
export const assetTypeEnum = pgEnum("asset_type", ASSET_TYPES);

/**
 * One row per user per month: what came in and what went out.
 *
 * `user_id` is the Better Auth user id (auth_users.id). It has no foreign key yet, since
 * rows created under Clerk carried Clerk ids until scripts/create-user.ts moved them; every
 * query filters on it instead.
 */
export const monthlyFinances = pgTable(
  "monthly_finances",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    year: smallint("year").notNull(),
    month: smallint("month").notNull(),
    incomeOre: ore("income_ore").notNull(),
    spendingOre: ore("spending_ore").notNull(),
    ...timestamps,
  },
  (table) => [
    unique("monthly_finances_user_month").on(table.userId, table.year, table.month),
    check("monthly_finances_month_range", sql`${table.month} between 1 and 12`),
    check(
      "monthly_finances_non_negative",
      sql`${table.incomeOre} >= 0 and ${table.spendingOre} >= 0`,
    ),
  ],
);

export const assets = pgTable(
  "assets",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    type: assetTypeEnum("type").notNull(),
    ...timestamps,
  },
  (table) => [index("assets_user_id").on(table.userId)],
);

/**
 * What an asset was worth, recorded per month. Deleting an asset deletes its history.
 */
export const assetValues = pgTable(
  "asset_values",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    assetId: integer("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    year: smallint("year").notNull(),
    month: smallint("month").notNull(),
    valueOre: ore("value_ore").notNull(),
    ...timestamps,
  },
  (table) => [
    unique("asset_values_asset_month").on(table.assetId, table.year, table.month),
    check("asset_values_month_range", sql`${table.month} between 1 and 12`),
    check("asset_values_non_negative", sql`${table.valueOre} >= 0`),
  ],
);
