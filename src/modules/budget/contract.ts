import { z } from "zod";
import { ASSET_TYPES } from "./domain/asset-type.js";
import { SSB_HOUSING_TYPES, SSB_REGIONS } from "./domain/estimate.js";
import type { MonthCashFlow } from "./domain/cash-flow.js";

/**
 * The request bodies the API accepts, shared by the SPA's forms and the server.
 *
 * Amounts cross the wire as integer øre. The SPA turns what the user typed into øre with
 * parseKroner(), so the server never sees "62 000" and never has to guess at it.
 */

const ore = z
  .number({ error: "Enter an amount." })
  .int("Amounts are whole øre.")
  .min(0, "Amounts cannot be negative.")
  .max(Number.MAX_SAFE_INTEGER, "That amount is too large.");

export const cashFlowInput = z.object({
  incomeOre: ore,
  spendingOre: ore,
});

export const assetInput = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(255, "Keep the name under 255 characters."),
  type: z.enum(ASSET_TYPES, { error: "Choose a type." }),
  /** The user's share in basis points (5500 is 55 %); the whole asset when left out. */
  ownershipShareBp: z
    .number({ error: "Enter a share." })
    .int("Use whole hundredths of a percent.")
    .min(1, "The share must be more than 0 %.")
    .max(10_000, "The share can be at most 100 %.")
    .default(10_000),
});

/**
 * One month's values for several assets. A null value means "nothing recorded" and
 * deletes any existing value, which is how blanking a field on the month form works.
 */
export const monthValuesInput = z.object({
  values: z
    .array(z.object({ assetId: z.number().int().positive(), ore: ore.nullable() }))
    .refine(
      (values) => new Set(values.map((value) => value.assetId)).size === values.length,
      "Each asset may appear only once.",
    ),
});

/**
 * How to estimate an asset between recorded values. A home follows SSB's regional index;
 * anything else may lose a fixed share of its value a year (capped at 50 %).
 */
export const estimatorInput = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("house_index"),
    region: z.enum(Object.keys(SSB_REGIONS) as [keyof typeof SSB_REGIONS]),
    housingType: z.enum(Object.keys(SSB_HOUSING_TYPES) as [keyof typeof SSB_HOUSING_TYPES]),
  }),
  z.object({
    kind: z.literal("depreciation"),
    annualRateBp: z.number().int().min(0, "Use 0 % or more.").max(5_000, "Use at most 50 %."),
  }),
]);

export const vehicleInput = z.object({
  registration: z.string().trim().min(2, "Enter the registration number.").max(10),
});

/**
 * A purchase or sale in a stock or fund account. `symbol` is the price provider's, as
 * the instrument search returned it; `amountOre` is what was paid including fees, or
 * received after them, in kroner.
 */
export const tradeInput = z.object({
  symbol: z.string().trim().min(1, "Choose a share or fund.").max(32),
  date: z.iso.date("Enter a date."),
  side: z.enum(["buy", "sell"]),
  units: z
    .number({ error: "Enter the number of units." })
    .positive("Enter more than 0 units.")
    .max(1e12, "That is too many units."),
  amountOre: ore,
});

export type CashFlowInput = z.infer<typeof cashFlowInput>;
/** What a client sends; the share may be left out (the whole asset). */
export type AssetInput = z.input<typeof assetInput>;
export type MonthValuesInput = z.infer<typeof monthValuesInput>;
export type EstimatorInput = z.infer<typeof estimatorInput>;
export type TradeInput = z.infer<typeof tradeInput>;

export type MonthlyFinance = MonthCashFlow;
