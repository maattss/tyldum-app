import { type LoanInput, loanInput } from "@/modules/budget/contract";
import type { LoanTerms, Repayment } from "@/modules/budget/domain/loan";
import { parseKroner } from "@/modules/budget/domain/money";
import { toInputValue } from "@/modules/budget/domain/money-input";
import { RATE_MESSAGE } from "./item";
import { MESSAGES, type Result } from "./month";

/** A loan's terms as typed: the rate as a percentage ("4,95"), amounts in kroner. */
export type LoanDraft = { rate: string; repayment: Repayment; term: string; fee: string };

export type LoanErrors = Partial<Record<keyof LoanDraft, string>>;

export function loanDraftOf(terms: LoanTerms | null | undefined): LoanDraft {
  return terms
    ? {
        rate: String(terms.annualRateBp / 100).replace(".", ","),
        repayment: terms.repayment,
        term: toInputValue(terms.termOre),
        fee: terms.feeOre === 0 ? "" : toInputValue(terms.feeOre),
      }
    : { rate: "", repayment: "annuity", term: "", fee: "" };
}

/** Check typed terms with the API's own schema; a blank fee is no fee. */
export function readLoan(draft: LoanDraft): Result<LoanInput, LoanErrors> {
  const errors: LoanErrors = {};
  const rateText = draft.rate.trim().replace(/\s*%$/, "").replace(",", ".");
  const rate = /^\d+(\.\d{1,2})?$/.test(rateText) ? Math.round(Number(rateText) * 100) : null;
  const term = parseKroner(draft.term);
  const fee = parseKroner(draft.fee);

  if (rate === null) {
    errors.rate = RATE_MESSAGE;
  }

  if (term.kind !== "amount") {
    errors.term = term.kind === "empty" ? MESSAGES.required : MESSAGES.notANumber;
  }

  if (fee.kind === "invalid") {
    errors.fee = MESSAGES.blankOrNumber;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const parsed = loanInput.safeParse({
    annualRateBp: rate,
    repayment: draft.repayment,
    termOre: term.kind === "amount" ? term.ore : 0,
    feeOre: fee.kind === "amount" ? fee.ore : 0,
  });

  if (parsed.success) {
    return { ok: true, input: parsed.data };
  }

  for (const issue of parsed.error.issues) {
    const field = { annualRateBp: "rate", termOre: "term", feeOre: "fee" }[String(issue.path[0])];

    if (field !== undefined) {
      errors[field as keyof LoanErrors] ??= issue.message;
    }
  }

  return { ok: false, errors };
}
