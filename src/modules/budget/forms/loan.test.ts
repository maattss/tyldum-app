import { describe, expect, test } from "vite-plus/test";
import { loanDraftOf, readLoan } from "./loan";

describe("readLoan", () => {
  test("reads typed terms", () => {
    expect(readLoan({ rate: "4,95", repayment: "annuity", term: "15 000", fee: "50" })).toEqual({
      ok: true,
      input: { annualRateBp: 495, repayment: "annuity", termOre: 1_500_000, feeOre: 5_000 },
    });
  });

  test("a blank fee is no fee", () => {
    const result = readLoan({ rate: "5", repayment: "serial", term: "4 000", fee: "" });

    expect(result.ok && result.input.feeOre).toBe(0);
  });

  test("says what is wrong", () => {
    expect(readLoan({ rate: "fem", repayment: "annuity", term: "", fee: "x" })).toEqual({
      ok: false,
      errors: {
        rate: "Enter a percentage, like 32 or 32,5.",
        term: "Enter an amount.",
        fee: "Enter an amount, or leave this blank.",
      },
    });
    expect(readLoan({ rate: "150", repayment: "annuity", term: "0", fee: "" })).toEqual({
      ok: false,
      errors: { rate: "Use at most 100 %.", term: "Enter more than 0 kr." },
    });
  });

  test("round-trips through loanDraftOf", () => {
    const terms = { annualRateBp: 495, repayment: "serial" as const, termOre: 400_000, feeOre: 0 };

    expect(readLoan(loanDraftOf(terms))).toEqual({ ok: true, input: terms });
  });
});
