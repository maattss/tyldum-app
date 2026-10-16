import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";
import { ASSET_TYPES } from "../../../src/modules/budget/domain/asset-type.js";
import {
  CADENCES,
  COST_CATEGORIES,
  ITEM_KINDS,
  type Payslip,
} from "../../../src/modules/budget/domain/budget-items.js";
import { REPAYMENTS } from "../../../src/modules/budget/domain/loan.js";
import { RENTAL_EVENT_KINDS } from "../../../src/modules/budget/domain/rental.js";
import { INSTRUMENT_KINDS } from "../../../src/modules/budget/domain/market.js";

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
 * `user_id` is the Better Auth user id (auth_users.id), without a foreign key, as in every
 * module's tables: every query filters on it, and an account is never deleted.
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
    /**
     * The user's share in basis points: 5500 is 55 %. Values are recorded for the whole
     * asset; net worth counts only this share, so the share can change without rewriting
     * history.
     */
    ownershipShareBp: integer("ownership_share_bp").notNull().default(10_000),
    ...timestamps,
  },
  (table) => [
    index("assets_user_id").on(table.userId),
    check("assets_ownership_share_range", sql`${table.ownershipShareBp} between 1 and 10000`),
  ],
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

export const estimatorKindEnum = pgEnum("estimator_kind", ["house_index", "depreciation"]);

/**
 * How to estimate an asset's value between the values the user records (see
 * src/lib/domain/estimate.ts). One row per asset at most; no row means carry forward.
 * The checks make each kind carry exactly the settings it needs.
 */
export const assetEstimators = pgTable(
  "asset_estimators",
  {
    assetId: integer("asset_id")
      .primaryKey()
      .references(() => assets.id, { onDelete: "cascade" }),
    kind: estimatorKindEnum("kind").notNull(),
    ssbRegion: text("ssb_region"),
    ssbHousingType: text("ssb_housing_type"),
    /** Yearly depreciation in basis points: 1200 is 12 %. */
    annualRateBp: integer("annual_rate_bp"),
    ...timestamps,
  },
  (table) => [
    check(
      "asset_estimators_settings",
      sql`(${table.kind} = 'house_index' and ${table.ssbRegion} is not null and ${table.ssbHousingType} is not null and ${table.annualRateBp} is null)
        or (${table.kind} = 'depreciation' and ${table.annualRateBp} between 0 and 10000 and ${table.ssbRegion} is null and ${table.ssbHousingType} is null)`,
    ),
  ],
);

/**
 * A loan's terms (see src/modules/budget/domain/loan.ts), on a mortgage or other loan. Its
 * balance is then paid down between the values the user records, and its monthly term
 * goes into the budget as interest and fees (a cost) and principal (a saving).
 */
export const assetLoans = pgTable(
  "asset_loans",
  {
    assetId: integer("asset_id")
      .primaryKey()
      .references(() => assets.id, { onDelete: "cascade" }),
    /** Nominal yearly interest in basis points: 495 is 4.95 %. */
    annualRateBp: integer("annual_rate_bp").notNull(),
    repayment: text("repayment", { enum: REPAYMENTS }).notNull(),
    /** Annuity: the monthly payment of interest and principal. Serial: the principal. */
    termOre: ore("term_ore").notNull(),
    feeOre: ore("fee_ore").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    check("asset_loans_repayment", sql`${table.repayment} in ('annuity', 'serial')`),
    check("asset_loans_rate", sql`${table.annualRateBp} between 0 and 10000`),
    check("asset_loans_amounts", sql`${table.termOre} > 0 and ${table.feeOre} >= 0`),
  ],
);

/**
 * A car's registration and the details Statens vegvesen returned for it, kept so the
 * lookup is made once rather than on every page view.
 */
export const assetVehicles = pgTable("asset_vehicles", {
  assetId: integer("asset_id")
    .primaryKey()
    .references(() => assets.id, { onDelete: "cascade" }),
  registration: varchar("registration", { length: 7 }).notNull(),
  make: text("make"),
  model: text("model"),
  firstRegistered: date("first_registered"),
  fuel: text("fuel"),
  ...timestamps,
});

/**
 * SSB's price index for used homes (table 07221), quarterly by region and housing type.
 * A local copy refreshed by a weekly cron (Mondays; SSB publishes quarterly), so pages
 * never wait on SSB.
 */
export const housePriceIndexes = pgTable(
  "house_price_indexes",
  {
    region: text("region").notNull(),
    housingType: text("housing_type").notNull(),
    year: smallint("year").notNull(),
    quarter: smallint("quarter").notNull(),
    value: doublePrecision("value").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.region, table.housingType, table.year, table.quarter] }),
  ],
);

/**
 * A share, fund or ETF the price provider knows, shared by every account that holds it.
 * `symbol` is the provider's own ("SBNOR.OL", "TSLA", "0P0000PS3V.IR").
 */
export const instruments = pgTable("instruments", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  symbol: varchar("symbol", { length: 32 }).notNull().unique(),
  name: text("name").notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  kind: text("kind", { enum: INSTRUMENT_KINDS }).notNull(),
  ...timestamps,
});

/**
 * A purchase or sale in a stock or fund account. Holdings are the sum of these, so the
 * units held in any month are known (see src/modules/budget/domain/market.ts).
 */
export const assetTrades = pgTable(
  "asset_trades",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    assetId: integer("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    instrumentId: integer("instrument_id")
      .notNull()
      .references(() => instruments.id),
    date: date("date").notNull(),
    side: text("side", { enum: ["buy", "sell"] }).notNull(),
    units: doublePrecision("units").notNull(),
    /** Paid including fees (buy) or received after fees (sell), in øre. */
    amountOre: ore("amount_ore").notNull(),
    ...timestamps,
  },
  (table) => [
    index("asset_trades_asset_id").on(table.assetId),
    check("asset_trades_side", sql`${table.side} in ('buy', 'sell')`),
    check("asset_trades_positive", sql`${table.units} > 0 and ${table.amountOre} >= 0`),
  ],
);

/** Daily closes (a fund's NAV), stored by the market cron so pages never wait on a provider. */
export const instrumentPrices = pgTable(
  "instrument_prices",
  {
    instrumentId: integer("instrument_id")
      .notNull()
      .references(() => instruments.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    close: doublePrecision("close").notNull(),
  },
  (table) => [primaryKey({ columns: [table.instrumentId, table.date] })],
);

/** Norges Bank's daily exchange rates: NOK per one unit of `currency`. */
export const currencyRates = pgTable(
  "currency_rates",
  {
    currency: varchar("currency", { length: 3 }).notNull(),
    date: date("date").notNull(),
    nok: doublePrecision("nok").notNull(),
  },
  (table) => [primaryKey({ columns: [table.currency, table.date] })],
);

/**
 * A rented-out home: the property and the loan on it, by asset (either may be left out).
 * Fixed items point at the unit they belong to (see src/modules/budget/domain/rental.ts).
 */
export const rentalUnits = pgTable(
  "rental_units",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    propertyAssetId: integer("property_asset_id").references(() => assets.id, {
      onDelete: "set null",
    }),
    mortgageAssetId: integer("mortgage_asset_id").references(() => assets.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (table) => [index("rental_units_user_id").on(table.userId)],
);

/** A month a unit stood empty, or a one-off cost (a repair), as it happened. */
export const rentalEvents = pgTable(
  "rental_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    unitId: integer("unit_id")
      .notNull()
      .references(() => rentalUnits.id, { onDelete: "cascade" }),
    year: smallint("year").notNull(),
    month: smallint("month").notNull(),
    kind: text("kind", { enum: RENTAL_EVENT_KINDS }).notNull(),
    amountOre: ore("amount_ore").notNull().default(0),
    note: varchar("note", { length: 255 }).notNull().default(""),
    ...timestamps,
  },
  (table) => [
    index("rental_events_unit_id").on(table.unitId),
    check("rental_events_month_range", sql`${table.month} between 1 and 12`),
    check(
      "rental_events_kind",
      sql`(${table.kind} = 'vacancy' and ${table.amountOre} = 0) or (${table.kind} = 'cost' and ${table.amountOre} > 0)`,
    ),
  ],
);

/**
 * The budget's fixed items: income, costs and savings, each paid or received on a cadence
 * from its start month (see src/modules/budget/domain/budget-items.ts). The end month,
 * when set, is the last one the item counts in.
 */
export const budgetItems = pgTable(
  "budget_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    kind: text("kind", { enum: ITEM_KINDS }).notNull(),
    category: text("category", { enum: COST_CATEGORIES }),
    /** What is paid or received each time the item falls due. */
    amountOre: ore("amount_ore").notNull(),
    cadence: text("cadence", { enum: CADENCES }).notNull(),
    startYear: smallint("start_year").notNull(),
    startMonth: smallint("start_month").notNull(),
    endYear: smallint("end_year"),
    endMonth: smallint("end_month"),
    /**
     * Monthly income as the payslip shows it; `amount_ore` then holds an ordinary month's
     * net pay, kept in step by the API.
     */
    payslip: jsonb("payslip").$type<Payslip>(),
    /** The rental unit the item belongs to; null for the household's own. */
    rentalUnitId: integer("rental_unit_id").references(() => rentalUnits.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (table) => [
    index("budget_items_user_id").on(table.userId),
    check("budget_items_kind", sql`${table.kind} in ('income', 'cost', 'saving')`),
    check("budget_items_cadence", sql`${table.cadence} in ('monthly', 'quarterly', 'yearly')`),
    // Exactly the costs have a category.
    check(
      "budget_items_category",
      sql`(${table.kind} = 'cost' and ${table.category} in ('housing', 'food', 'transport', 'insurance', 'subscriptions', 'loans', 'other')) or (${table.kind} <> 'cost' and ${table.category} is null)`,
    ),
    check("budget_items_positive", sql`${table.amountOre} > 0`),
    check(
      "budget_items_months",
      sql`${table.startMonth} between 1 and 12 and (${table.endYear} is null) = (${table.endMonth} is null) and (${table.endMonth} is null or ${table.endMonth} between 1 and 12)`,
    ),
    check(
      "budget_items_payslip",
      sql`${table.payslip} is null or (${table.kind} = 'income' and ${table.cadence} = 'monthly')`,
    ),
    check(
      "budget_items_end_after_start",
      sql`${table.endYear} is null or ${table.endYear} * 100 + ${table.endMonth} >= ${table.startYear} * 100 + ${table.startMonth}`,
    ),
  ],
);
