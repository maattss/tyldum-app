import { describe, expect, test } from "vite-plus/test";
import { kr } from "@/modules/budget/domain/money";
import { draftOre, MESSAGES, readCashFlow, readMonthValues } from "./month";

describe("readCashFlow", () => {
  test("reads grouped amounts into øre", () => {
    expect(readCashFlow({ income: "52 000", spending: "31 500,50" })).toEqual({
      ok: true,
      input: { incomeOre: kr(52_000), spendingOre: 3_150_050 },
    });
  });

  test("requires both amounts, since a month's cash flow is one claim", () => {
    expect(readCashFlow({ income: "", spending: "1000" })).toEqual({
      ok: false,
      errors: { income: MESSAGES.required },
    });
  });

  test("names the field with each problem", () => {
    expect(readCashFlow({ income: "abc", spending: "-5" })).toEqual({
      ok: false,
      errors: { income: MESSAGES.notANumber, spending: MESSAGES.negative },
    });
  });

  test("accepts a zero", () => {
    expect(readCashFlow({ income: "0", spending: "0" }).ok).toBe(true);
  });
});

describe("readMonthValues", () => {
  test("sends a blank field as null, so the API deletes it rather than storing zero", () => {
    expect(readMonthValues([1, 2, 3], { 1: "4 000 000", 2: "", 3: "0" })).toEqual({
      ok: true,
      input: {
        values: [
          { assetId: 1, ore: kr(4_000_000) },
          { assetId: 2, ore: null },
          { assetId: 3, ore: 0 },
        ],
      },
    });
  });

  test("treats a field the user never touched as blank", () => {
    expect(readMonthValues([7], {})).toEqual({
      ok: true,
      input: { values: [{ assetId: 7, ore: null }] },
    });
  });

  test("reports problems by asset id, never by array position", () => {
    // Laravel's default message once read "The values.7 field must be at least 0".
    expect(readMonthValues([4, 9], { 4: "x", 9: "-1" })).toEqual({
      ok: false,
      errors: { 4: MESSAGES.blankOrNumber, 9: MESSAGES.negative },
    });
  });
});

describe("draftOre", () => {
  test("counts half-typed or invalid text as zero instead of breaking a running total", () => {
    expect(draftOre("12 500")).toBe(kr(12_500));
    expect(draftOre("12a")).toBe(0);
    expect(draftOre(undefined)).toBe(0);
  });
});
