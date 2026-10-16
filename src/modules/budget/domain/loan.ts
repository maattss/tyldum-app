import type { Ore } from "./money.js";

/**
 * A loan paid down monthly: what each term splits into, and the balance it leaves.
 *
 * An annuity loan ("annuitetslån") pays the same each month, mostly interest at first and
 * mostly principal at the end. A serial loan ("serielån") pays the same principal each
 * month, plus interest on what is left, so the payment shrinks over time. Interest is the
 * yearly rate over twelve months on the balance before the payment.
 */

export const REPAYMENTS = ["annuity", "serial"] as const;
export type Repayment = (typeof REPAYMENTS)[number];

export type LoanTerms = {
  /** Nominal yearly interest in basis points: 495 is 4.95 %. */
  annualRateBp: number;
  repayment: Repayment;
  /**
   * The monthly payment of interest and principal for an annuity loan; the monthly
   * principal for a serial loan. Fees are apart.
   */
  termOre: Ore;
  /** The fee charged with each term ("termingebyr"). */
  feeOre: Ore;
};

export type Term = { interest: Ore; principal: Ore; fee: Ore };

/** One month's term on a balance: interest, the principal it pays down, and the fee. */
export function termOn(balance: Ore, terms: LoanTerms): Term {
  if (balance <= 0) {
    return { interest: 0, principal: 0, fee: 0 };
  }

  const interest = Math.round((balance * terms.annualRateBp) / 120_000);
  // An annuity smaller than the interest pays nothing down; it never adds to the debt here.
  const due = terms.repayment === "annuity" ? Math.max(0, terms.termOre - interest) : terms.termOre;

  return { interest, principal: Math.min(due, balance), fee: terms.feeOre };
}

/** The balance after `months` monthly terms, never below zero. */
export function amortise(balance: Ore, terms: LoanTerms, months: number): Ore {
  let left = balance;

  for (let month = 0; month < months && left > 0; month++) {
    left -= termOn(left, terms).principal;
  }

  return left;
}
