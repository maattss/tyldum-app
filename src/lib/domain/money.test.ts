import { describe, expect, test } from "vite-plus/test";
import {
  formatCompact,
  formatKr,
  formatNumber,
  kr,
  MINUS_SIGN,
  NBSP,
  parseKroner,
} from "./money.js";

const NARROW_NBSP = String.fromCharCode(0x202f);

describe("formatKr", () => {
  test("groups thousands with a non-breaking space", () => {
    // The same character sits before "kr", so an amount never wraps mid-number.
    expect(formatKr(kr(45_000))).toBe(`45${NBSP}000${NBSP}kr`);
    expect(formatKr(kr(999))).toBe(`999${NBSP}kr`);
    expect(formatKr(kr(1_234_567))).toBe(`1${NBSP}234${NBSP}567${NBSP}kr`);
  });

  test("uses a decimal comma, as Norwegian convention wants", () => {
    expect(formatKr(123_450, 2)).toBe(`1${NBSP}234,50${NBSP}kr`);
  });

  test("keeps the sign of negative amounts", () => {
    expect(formatKr(kr(-2_500))).toBe(`-2${NBSP}500${NBSP}kr`);
  });

  test("rounds half away from zero, in both directions", () => {
    expect(formatKr(150)).toBe(`2${NBSP}kr`);
    expect(formatKr(-150)).toBe(`-2${NBSP}kr`);
  });

  test("never shows a negative zero", () => {
    expect(formatKr(-40)).toBe(`0${NBSP}kr`);
  });
});

describe("formatNumber", () => {
  test("omits the suffix, for table columns", () => {
    expect(formatNumber(kr(45_000))).toBe(`45${NBSP}000`);
  });
});

describe("formatCompact", () => {
  test("is short enough for axis ticks", () => {
    expect(formatCompact(0)).toBe("0");
    expect(formatCompact(kr(999))).toBe("999");
    expect(formatCompact(kr(45_000))).toBe("45k");
    expect(formatCompact(kr(1_200_000))).toBe("1,2M");
    expect(formatCompact(kr(15_000_000))).toBe("15M");
  });

  test("signs negatives so a negative axis reads correctly", () => {
    expect(formatCompact(kr(-45_000))).toBe("-45k");
    expect(formatCompact(kr(-1_200_000))).toBe("-1,2M");
  });
});

describe("parseKroner", () => {
  test("strips the group separators a person types", () => {
    expect(parseKroner("62 000")).toEqual({ kind: "amount", ore: kr(62_000) });
    expect(parseKroner(`62${NBSP}000`)).toEqual({ kind: "amount", ore: kr(62_000) });
    expect(parseKroner(`1${NARROW_NBSP}234${NARROW_NBSP}567`)).toEqual({
      kind: "amount",
      ore: kr(1_234_567),
    });
  });

  test("treats a comma as the decimal separator", () => {
    expect(parseKroner("1234,50")).toEqual({ kind: "amount", ore: 123_450 });
    expect(parseKroner("62 000,25")).toEqual({ kind: "amount", ore: 6_200_025 });
  });

  test("reads dots as grouping when a comma comes after them", () => {
    // "1.234,56" is the usual Norwegian paste.
    expect(parseKroner("1.234,56")).toEqual({ kind: "amount", ore: 123_456 });
  });

  test("leaves a plain dot decimal alone", () => {
    expect(parseKroner("1234.56")).toEqual({ kind: "amount", ore: 123_456 });
  });

  test("accepts negatives, including the minus sign the UI displays", () => {
    expect(parseKroner("-2500")).toEqual({ kind: "amount", ore: kr(-2_500) });
    expect(parseKroner(`${MINUS_SIGN}2500`)).toEqual({ kind: "amount", ore: kr(-2_500) });
  });

  test("reports malformed input as invalid instead of inventing a number", () => {
    expect(parseKroner("12.34.56")).toEqual({ kind: "invalid" });
    expect(parseKroner("abc")).toEqual({ kind: "invalid" });
    expect(parseKroner("12abc")).toEqual({ kind: "invalid" });
  });

  test("rejects fractions of an øre rather than rounding them away", () => {
    expect(parseKroner("1,005")).toEqual({ kind: "invalid" });
  });

  test("rejects amounts too large to hold exactly", () => {
    expect(parseKroner("99999999999999999")).toEqual({ kind: "invalid" });
  });

  test("tells blank apart from zero", () => {
    // Blank means "nothing recorded" and deletes a value; zero is a recorded zero.
    expect(parseKroner("")).toEqual({ kind: "empty" });
    expect(parseKroner("   ")).toEqual({ kind: "empty" });
    expect(parseKroner("0")).toEqual({ kind: "amount", ore: 0 });
  });

  test("round-trips this app's own formatting", () => {
    // What the user sees is what they may retype or paste back in.
    for (const amount of [0, kr(999), kr(45_000), kr(1_234_567), -123_450]) {
      expect(parseKroner(formatNumber(amount, 2))).toEqual({ kind: "amount", ore: amount });
    }
  });
});
