import { describe, expect, test } from "vite-plus/test";
import { amortise, type LoanTerms, termOn } from "./loan";
import { kr } from "./money";

const annuity: LoanTerms = {
  annualRateBp: 600,
  repayment: "annuity",
  termOre: kr(15_000),
  feeOre: kr(50),
};
const serial: LoanTerms = { ...annuity, repayment: "serial", termOre: kr(5_000) };

describe("a month's term", () => {
  test("interest is a twelfth of the yearly rate on the balance", () => {
    expect(termOn(kr(2_000_000), annuity)).toEqual({
      interest: kr(10_000),
      principal: kr(5_000),
      fee: kr(50),
    });
  });

  test("a serial loan pays the same principal, so the payment shrinks", () => {
    expect(termOn(kr(2_000_000), serial)).toEqual({
      interest: kr(10_000),
      principal: kr(5_000),
      fee: kr(50),
    });
    expect(termOn(kr(1_000_000), serial).interest).toBe(kr(5_000));
  });

  test("an annuity pays down more as the balance falls", () => {
    expect(termOn(kr(1_000_000), annuity).principal).toBe(kr(10_000));
  });

  test("the last term pays only what is left, and a paid loan costs nothing", () => {
    expect(termOn(kr(3_000), serial).principal).toBe(kr(3_000));
    expect(termOn(0, serial)).toEqual({ interest: 0, principal: 0, fee: 0 });
  });

  test("an annuity below the interest pays nothing down", () => {
    expect(termOn(kr(10_000_000), annuity).principal).toBe(0);
  });
});

describe("amortise", () => {
  test("takes one term's principal off each month", () => {
    expect(amortise(kr(2_000_000), serial, 0)).toBe(kr(2_000_000));
    expect(amortise(kr(2_000_000), serial, 12)).toBe(kr(1_940_000));
    // Annuity: 5 000, then a little more each month as interest falls.
    expect(amortise(kr(2_000_000), annuity, 2)).toBe(kr(2_000_000) - kr(5_000) - kr(5_025));
  });

  test("stops at zero", () => {
    expect(amortise(kr(12_000), serial, 10)).toBe(0);
  });
});
