import { z } from "zod";
import { ASSET_TYPES } from "./domain/asset-type.js";
import { SSB_HOUSING_TYPES, SSB_REGIONS } from "./domain/estimate.js";
import { CADENCES, COST_CATEGORIES, ITEM_KINDS, ordinaryNetPay } from "./domain/budget-items.js";
import type { MonthCashFlow } from "./domain/cash-flow.js";
import { REPAYMENTS } from "./domain/loan.js";
import { RENTAL_EVENT_KINDS } from "./domain/rental.js";
import { monthKey } from "./domain/year-month.js";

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

/**
 * A loan's terms. For an annuity loan the term is the monthly payment of interest and
 * principal; for a serial loan, the monthly principal. The fee is apart from either.
 */
export const loanInput = z.object({
  annualRateBp: z
    .number({ error: "Enter the interest rate." })
    .int("Use at most two decimals.")
    .min(0, "Use 0 % or more.")
    .max(10_000, "Use at most 100 %."),
  repayment: z.enum(REPAYMENTS, { error: "Choose annuity or serial." }),
  termOre: ore.min(1, "Enter more than 0 kr."),
  feeOre: ore.default(0),
});

const assetId = z.number().int().positive().nullable().default(null);

/** A rented-out home: its name, and the property and loan it is, as assets. */
export const rentalUnitInput = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(255, "Keep the name under 255 characters."),
  propertyAssetId: assetId,
  mortgageAssetId: assetId,
});

/**
 * A month a unit stood empty, or a one-off cost. A vacancy has no amount (any sent is
 * dropped); a cost needs one, and a note saying what it was.
 */
export const rentalEventInput = z
  .object({
    year: z.number().int().min(1900).max(2200),
    month: z.number().int().min(1).max(12),
    kind: z.enum(RENTAL_EVENT_KINDS),
    amountOre: ore.default(0),
    note: z.string().trim().max(255, "Keep the note under 255 characters.").default(""),
  })
  .superRefine((event, context) => {
    if (event.kind === "cost" && event.amountOre < 1) {
      context.addIssue({ code: "custom", path: ["amountOre"], message: "Enter more than 0 kr." });
    }

    if (event.kind === "cost" && event.note === "") {
      context.addIssue({ code: "custom", path: ["note"], message: "Say what it was." });
    }
  })
  .transform((event) => (event.kind === "vacancy" ? { ...event, amountOre: 0 } : event));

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

/** A trade corrected after the fact: everything but what was traded. */
export const tradeUpdateInput = tradeInput.omit({ symbol: true });

const yearMonth = z.object({
  year: z.number().int().min(1900).max(2200),
  month: z.number().int().min(1).max(12),
});

/**
 * Monthly pay as the payslip shows it. Tax is either a percentage of pay plus benefits in
 * kind, or the table amount the payslip shows for an ordinary month.
 */
export const payslipInput = z.object({
  grossOre: ore.min(1, "Enter the pay before tax."),
  benefitsInKindOre: ore.default(0),
  deductionsOre: ore.default(0),
  tax: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("percent"),
      rateBp: z
        .number({ error: "Enter the tax rate." })
        .int("Use at most two decimals.")
        .min(0, "Use 0 % or more.")
        .max(10_000, "Use at most 100 %."),
    }),
    z.object({ kind: z.literal("table"), ore }),
  ]),
});

/**
 * A fixed item in the budget. A cost needs a category; income and savings have none, and
 * any category sent with them is dropped. The end month, when there is one, is the last
 * month the item counts in.
 *
 * Monthly income may come from a payslip instead of an amount; the amount is then the net
 * pay of an ordinary month, worked out here, whatever was sent.
 */
export const budgetItemInput = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Give it a name.")
      .max(255, "Keep the name under 255 characters."),
    kind: z.enum(ITEM_KINDS, { error: "Choose a kind." }),
    category: z.enum(COST_CATEGORIES, { error: "Choose a category." }).nullable().default(null),
    amountOre: ore,
    cadence: z.enum(CADENCES, { error: "Choose how often." }),
    start: yearMonth,
    end: yearMonth.nullable().default(null),
    payslip: payslipInput.nullable().default(null),
    /** The rental unit the item belongs to; null (or left out) for the household's own. */
    rentalUnitId: z.number().int().positive().nullable().default(null),
  })
  .superRefine((item, context) => {
    if (item.payslip === null && item.amountOre < 1) {
      context.addIssue({ code: "custom", path: ["amountOre"], message: "Enter more than 0 kr." });
    }

    if (item.payslip !== null) {
      if (item.kind !== "income" || item.cadence !== "monthly") {
        context.addIssue({
          code: "custom",
          path: ["payslip"],
          message: "Only monthly income comes from a payslip.",
        });
      } else if (ordinaryNetPay(item.payslip) < 1) {
        context.addIssue({
          code: "custom",
          path: ["payslip"],
          message: "Tax and deductions leave nothing to pay out.",
        });
      }
    }

    if (item.kind === "cost" && item.category === null) {
      context.addIssue({ code: "custom", path: ["category"], message: "Choose a category." });
    }

    if (item.end !== null && monthKey(item.end) < monthKey(item.start)) {
      context.addIssue({
        code: "custom",
        path: ["end"],
        message: "The end cannot be before the start.",
      });
    }
  })
  .transform((item) => ({
    ...item,
    category: item.kind === "cost" ? item.category : null,
    amountOre: item.payslip === null ? item.amountOre : ordinaryNetPay(item.payslip),
  }));

export type CashFlowInput = z.infer<typeof cashFlowInput>;
/** What a client sends; the share may be left out (the whole asset). */
export type AssetInput = z.input<typeof assetInput>;
export type MonthValuesInput = z.infer<typeof monthValuesInput>;
export type EstimatorInput = z.infer<typeof estimatorInput>;
export type TradeInput = z.infer<typeof tradeInput>;
export type TradeUpdateInput = z.infer<typeof tradeUpdateInput>;
export type RentalUnitInput = z.input<typeof rentalUnitInput>;
export type RentalEventInput = z.input<typeof rentalEventInput>;
/** What a client sends; the fee may be left out. */
export type LoanInput = z.input<typeof loanInput>;
/** What a client sends; the category, end and payslip may be left out. */
export type BudgetItemInput = z.input<typeof budgetItemInput>;

export type MonthlyFinance = MonthCashFlow;
