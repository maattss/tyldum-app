import { type BudgetItemInput, budgetItemInput } from "@/modules/budget/contract";
import type {
  BudgetItem,
  Cadence,
  CostCategory,
  ItemKind,
  Payslip,
} from "@/modules/budget/domain/budget-items";
import { type Ore, parseKroner } from "@/modules/budget/domain/money";
import { toInputValue } from "@/modules/budget/domain/money-input";
import type { YearMonth } from "@/modules/budget/domain/year-month";
import { MESSAGES, type Result } from "./month";

/**
 * A fixed item as the form holds it. Months are "YYYY-MM", as an `<input type="month">`
 * gives them; an empty end means the item runs on. Income may come from a payslip
 * (`source`), and then the payslip's fields stand in for the amount.
 */
export type ItemDraft = {
  name: string;
  kind: ItemKind;
  category: CostCategory | "";
  amount: string;
  cadence: Cadence;
  start: string;
  end: string;
  source: "amount" | "payslip";
  gross: string;
  benefits: string;
  deductions: string;
  taxKind: Payslip["tax"]["kind"];
  /** The percentage as typed ("32,5"). */
  taxRate: string;
  taxAmount: string;
  /** The rental unit the item belongs to; null for the household's own. */
  rentalUnitId: number | null;
};

/** Per field, plus `payslip` for what is wrong with the payslip as a whole. */
export type ItemErrors = Partial<Record<keyof ItemDraft | "payslip", string>>;

const PAYSLIP_FIELDS = {
  source: "amount",
  gross: "",
  benefits: "",
  deductions: "",
  taxKind: "table",
  taxRate: "",
  taxAmount: "",
} as const;

export const MONTH_MESSAGE = "Choose a month.";
export const RATE_MESSAGE = "Enter a percentage, like 32 or 32,5.";

/** "2026-10" as a month, null for anything else. */
export function parseMonthInput(text: string): YearMonth | null {
  const match = /^(\d{4})-(\d{2})$/.exec(text.trim());

  if (match === null) {
    return null;
  }

  const at = { year: Number(match[1]), month: Number(match[2]) };

  return at.month >= 1 && at.month <= 12 ? at : null;
}

export function toMonthInput({ year, month }: YearMonth): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** An empty form for a new item: a monthly cost from this month. */
export function emptyDraft(now: YearMonth): ItemDraft {
  return {
    name: "",
    kind: "cost",
    category: "",
    amount: "",
    cadence: "monthly",
    start: toMonthInput(now),
    end: "",
    ...PAYSLIP_FIELDS,
    rentalUnitId: null,
  };
}

export function draftOf(item: BudgetItem): ItemDraft {
  return {
    name: item.name,
    kind: item.kind,
    category: item.category ?? "",
    cadence: item.cadence,
    start: toMonthInput(item.start),
    end: item.end === null ? "" : toMonthInput(item.end),
    rentalUnitId: item.rentalUnitId ?? null,
    ...(item.payslip === null
      ? PAYSLIP_FIELDS
      : {
          source: "payslip",
          gross: toInputValue(item.payslip.grossOre),
          benefits:
            item.payslip.benefitsInKindOre === 0
              ? ""
              : toInputValue(item.payslip.benefitsInKindOre),
          deductions:
            item.payslip.deductionsOre === 0 ? "" : toInputValue(item.payslip.deductionsOre),
          taxKind: item.payslip.tax.kind,
          taxRate: item.payslip.tax.kind === "percent" ? percentText(item.payslip.tax.rateBp) : "",
          taxAmount: item.payslip.tax.kind === "table" ? toInputValue(item.payslip.tax.ore) : "",
        }),
    // A payslip's amount is worked out from it; the field keeps nothing of its own.
    amount: item.payslip === null ? toInputValue(item.amountOre) : "",
  };
}

/** Basis points as a percentage to type over: 3250 → "32,5". */
function percentText(bp: number): string {
  return String(bp / 100).replace(".", ",");
}

/** A typed percentage in basis points; null when it is not one. */
function parsePercent(text: string): number | null {
  const trimmed = text.trim().replace(/\s*%$/, "").replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  return Math.round(Number(trimmed) * 100);
}

/** Whether the draft's income comes from a payslip. */
export function usesPayslip(draft: ItemDraft): boolean {
  return draft.kind === "income" && draft.source === "payslip";
}

type PayslipResult = { payslip: Payslip | null; errors: ItemErrors };

/** The payslip as typed, with an error per field that is not an amount. */
function readPayslip(draft: ItemDraft): PayslipResult {
  const errors: ItemErrors = {};
  const amount = (field: "gross" | "benefits" | "deductions" | "taxAmount", required: boolean) => {
    const parsed = parseKroner(draft[field]);

    if (parsed.kind === "empty") {
      if (required) {
        errors[field] = MESSAGES.required;
      }

      return 0;
    }

    if (parsed.kind === "invalid" || parsed.ore < 0) {
      errors[field] = parsed.kind === "invalid" ? MESSAGES.notANumber : MESSAGES.negative;

      return 0;
    }

    return parsed.ore;
  };
  const grossOre: Ore = amount("gross", true);
  const benefitsInKindOre = amount("benefits", false);
  const deductionsOre = amount("deductions", false);
  let tax: Payslip["tax"];

  if (draft.taxKind === "percent") {
    const rateBp = parsePercent(draft.taxRate);

    if (rateBp === null || rateBp > 10_000) {
      errors.taxRate = RATE_MESSAGE;
    }

    tax = { kind: "percent", rateBp: rateBp ?? 0 };
  } else {
    tax = { kind: "table", ore: amount("taxAmount", true) };
  }

  return {
    payslip:
      Object.keys(errors).length === 0 ? { grossOre, benefitsInKindOre, deductionsOre, tax } : null,
    errors,
  };
}

/** The payslip as far as it can be read, for showing the net pay while typing. */
export function payslipPreview(draft: ItemDraft): Payslip | null {
  return usesPayslip(draft) ? readPayslip(draft).payslip : null;
}

/**
 * Check a fixed item with the API's own zod schema, after turning the typed amount into
 * øre and the months into numbers, so the browser and the server agree on what is valid.
 */
export function readItem(draft: ItemDraft): Result<BudgetItemInput, ItemErrors> {
  const fromPayslip = usesPayslip(draft);
  const payslip = fromPayslip ? readPayslip(draft) : { payslip: null, errors: {} };
  const errors: ItemErrors = { ...payslip.errors };
  const amount = fromPayslip ? { kind: "amount" as const, ore: 0 } : parseKroner(draft.amount);
  const start = parseMonthInput(draft.start);
  const end = draft.end.trim() === "" ? null : parseMonthInput(draft.end);

  if (amount.kind === "empty") {
    errors.amount = MESSAGES.required;
  } else if (amount.kind === "invalid") {
    errors.amount = MESSAGES.notANumber;
  }

  // Fields already reported above; the schema would only fail again on the stand-in.
  if (fromPayslip && payslip.payslip === null) {
    return { ok: false, errors };
  }

  if (start === null) {
    errors.start = MONTH_MESSAGE;
  }

  if (draft.end.trim() !== "" && end === null) {
    errors.end = MONTH_MESSAGE;
  }

  const parsed = budgetItemInput.safeParse({
    name: draft.name,
    kind: draft.kind,
    category: draft.kind === "cost" && draft.category !== "" ? draft.category : null,
    amountOre: amount.kind === "amount" ? amount.ore : 0,
    // Pay arrives every month, so a payslip has no cadence to choose.
    cadence: fromPayslip ? "monthly" : draft.cadence,
    start: start ?? { year: 2000, month: 1 },
    end,
    payslip: payslip.payslip,
    rentalUnitId: draft.rentalUnitId,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = issue.path[0];
      const field = path === "amountOre" ? "amount" : path;

      if (
        (field === "name" ||
          field === "category" ||
          field === "amount" ||
          field === "start" ||
          field === "end" ||
          field === "payslip") &&
        errors[field] === undefined
      ) {
        errors[field] = issue.message;
      }
    }
  }

  return parsed.success && Object.keys(errors).length === 0
    ? { ok: true, input: parsed.data }
    : { ok: false, errors };
}
