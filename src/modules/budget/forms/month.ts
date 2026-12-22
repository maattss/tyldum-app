import type { CashFlowInput, MonthValuesInput } from "@/modules/budget/contract";
import { type Ore, parseKroner } from "@/modules/budget/domain/money";

/**
 * Turning what was typed on the month screen into an API request, or field errors.
 *
 * The same rules the API enforces, checked first in the browser so the user gets a
 * message next to the field instead of a round trip. The API validates again regardless.
 */

export type CashFlowDraft = { income: string; spending: string };

export type Result<Input, Errors> = { ok: true; input: Input } | { ok: false; errors: Errors };

// Here rather than in item.ts, so the copy in messages.ts does not pull in the contract's
// schemas (and zod) wherever budget copy is shown, the home page included.
export const MONTH_MESSAGE = "Choose a month.";
export const RATE_MESSAGE = "Enter a percentage, like 32 or 32,5.";

export const MESSAGES = {
  required: "Enter an amount.",
  notANumber: "Enter an amount, like 45 000.",
  blankOrNumber: "Enter an amount, or leave this blank.",
  negative: "An amount cannot be negative.",
} as const;

export function readCashFlow(
  draft: CashFlowDraft,
): Result<CashFlowInput, Partial<Record<keyof CashFlowDraft, string>>> {
  const errors: Partial<Record<keyof CashFlowDraft, string>> = {};
  const amounts: Partial<Record<keyof CashFlowDraft, Ore>> = {};

  for (const field of ["income", "spending"] as const) {
    const parsed = parseKroner(draft[field]);

    if (parsed.kind === "empty") {
      errors[field] = MESSAGES.required;
    } else if (parsed.kind === "invalid") {
      errors[field] = MESSAGES.notANumber;
    } else if (parsed.ore < 0) {
      errors[field] = MESSAGES.negative;
    } else {
      amounts[field] = parsed.ore;
    }
  }

  if (amounts.income === undefined || amounts.spending === undefined) {
    return { ok: false, errors };
  }

  return { ok: true, input: { incomeOre: amounts.income, spendingOre: amounts.spending } };
}

/**
 * What was typed in a form, by field, and nothing for a field left alone. An untouched
 * field shows what is saved, so it follows along when a fresher answer arrives after the
 * copy kept on the phone, and it is never sent back as though the user had typed it.
 */
export type Edits<Key extends PropertyKey> = Partial<Record<Key, string>>;

/** The edits with one field changed; back to what is saved, it is no edit any more. */
export function withEdit<Key extends PropertyKey>(
  edits: Edits<Key>,
  key: Key,
  value: string,
  saved: string,
): Edits<Key> {
  const next = { ...edits, [key]: value };

  if (value === saved) {
    delete next[key];
  }

  return next;
}

/** The edits left once some are saved: those typed, or typed again, meanwhile. */
export function withoutSaved<Key extends PropertyKey>(
  edits: Edits<Key>,
  sent: Edits<Key>,
): Edits<Key> {
  const next = { ...edits };

  for (const key of Object.keys(sent) as Key[]) {
    if (next[key] === sent[key]) {
      delete next[key];
    }
  }

  return next;
}

/**
 * The asset values edited for one month, keyed by asset id. Only those: a blank field
 * becomes null, which the API takes as "nothing recorded" and deletes (never zero), so
 * sending a field left blank would delete a value recorded on another device meanwhile.
 */
export function readMonthValues(
  edits: Edits<number>,
): Result<MonthValuesInput, Record<number, string>> {
  const errors: Record<number, string> = {};
  const values: MonthValuesInput["values"] = [];

  for (const [id, draft] of Object.entries(edits)) {
    const assetId = Number(id);
    const parsed = parseKroner(draft ?? "");

    if (parsed.kind === "invalid") {
      errors[assetId] = MESSAGES.blankOrNumber;
    } else if (parsed.kind === "amount" && parsed.ore < 0) {
      errors[assetId] = MESSAGES.negative;
    } else {
      values.push({ assetId, ore: parsed.kind === "empty" ? null : parsed.ore });
    }
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, input: { values } };
}

/**
 * The value of a draft for running totals while typing: what it parses to, or zero.
 *
 * Half-typed or invalid text counts as nothing rather than breaking the total; the field's
 * own error message is where invalid input is reported.
 */
export function draftOre(draft: string | undefined): Ore {
  const parsed = parseKroner(draft ?? "");

  return parsed.kind === "amount" ? parsed.ore : 0;
}
