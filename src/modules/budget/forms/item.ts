import { type BudgetItemInput, budgetItemInput } from "@/modules/budget/contract";
import type {
  BudgetItem,
  Cadence,
  CostCategory,
  ItemKind,
} from "@/modules/budget/domain/budget-items";
import { parseKroner } from "@/modules/budget/domain/money";
import { toInputValue } from "@/modules/budget/domain/money-input";
import type { YearMonth } from "@/modules/budget/domain/year-month";
import { MESSAGES, type Result } from "./month";

/**
 * A fixed item as the form holds it. Months are "YYYY-MM", as an `<input type="month">`
 * gives them; an empty end means the item runs on.
 */
export type ItemDraft = {
  name: string;
  kind: ItemKind;
  category: CostCategory | "";
  amount: string;
  cadence: Cadence;
  start: string;
  end: string;
};

export type ItemErrors = Partial<Record<keyof ItemDraft, string>>;

export const MONTH_MESSAGE = "Choose a month.";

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
  };
}

export function draftOf(item: BudgetItem): ItemDraft {
  return {
    name: item.name,
    kind: item.kind,
    category: item.category ?? "",
    amount: toInputValue(item.amountOre),
    cadence: item.cadence,
    start: toMonthInput(item.start),
    end: item.end === null ? "" : toMonthInput(item.end),
  };
}

/**
 * Check a fixed item with the API's own zod schema, after turning the typed amount into
 * øre and the months into numbers, so the browser and the server agree on what is valid.
 */
export function readItem(draft: ItemDraft): Result<BudgetItemInput, ItemErrors> {
  const errors: ItemErrors = {};
  const amount = parseKroner(draft.amount);
  const start = parseMonthInput(draft.start);
  const end = draft.end.trim() === "" ? null : parseMonthInput(draft.end);

  if (amount.kind === "empty") {
    errors.amount = MESSAGES.required;
  } else if (amount.kind === "invalid") {
    errors.amount = MESSAGES.notANumber;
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
    cadence: draft.cadence,
    start: start ?? { year: 2000, month: 1 },
    end,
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
          field === "end") &&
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
