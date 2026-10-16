import { describe, expect, test } from "vite-plus/test";
import type { Payslip } from "../domain/budget-items";
import { draftOf, emptyDraft, type ItemDraft, parseMonthInput, readItem } from "./item";

const draft = (overrides: Partial<ItemDraft>): ItemDraft => ({
  ...emptyDraft({ year: 2026, month: 10 }),
  name: "Strøm",
  category: "housing",
  amount: "1 500",
  ...overrides,
});

describe("readItem", () => {
  test("reads a typed item", () => {
    expect(readItem(draft({ cadence: "quarterly", end: "2027-06" }))).toEqual({
      ok: true,
      input: {
        name: "Strøm",
        kind: "cost",
        category: "housing",
        amountOre: 150_000,
        cadence: "quarterly",
        start: { year: 2026, month: 10 },
        end: { year: 2027, month: 6 },
        payslip: null,
        rentalUnitId: null,
      },
    });
  });

  test("drops the category of income", () => {
    const result = readItem(draft({ kind: "income" }));

    expect(result.ok && result.input.category).toBeNull();
  });

  test("says what is wrong, field by field", () => {
    const result = readItem(
      draft({ name: "", category: "", amount: "abc", start: "", end: "2026-13" }),
    );

    expect(result).toEqual({
      ok: false,
      errors: {
        name: "Give it a name.",
        category: "Choose a category.",
        amount: "Enter an amount, like 45 000.",
        start: "Choose a month.",
        end: "Choose a month.",
      },
    });
  });

  test("refuses an end before the start, and nothing to pay", () => {
    expect(readItem(draft({ end: "2026-09", amount: "0" }))).toEqual({
      ok: false,
      errors: { amount: "Enter more than 0 kr.", end: "The end cannot be before the start." },
    });
  });

  test("round-trips through draftOf", () => {
    const result = readItem(draft({}));

    expect(result.ok).toBe(true);

    if (result.ok) {
      const item = {
        id: 1,
        ...result.input,
        category: "housing" as const,
        end: null,
        payslip: null,
      };

      expect(readItem(draftOf(item))).toEqual(result);
    }
  });
});

test("parseMonthInput reads YYYY-MM only", () => {
  expect(parseMonthInput("2026-03")).toEqual({ year: 2026, month: 3 });
  expect(parseMonthInput("2026-3")).toBeNull();
  expect(parseMonthInput("2026-00")).toBeNull();
  expect(parseMonthInput("mars")).toBeNull();
});

describe("income from a payslip", () => {
  const payslipDraft = (overrides: Partial<ItemDraft>): ItemDraft =>
    draft({
      kind: "income",
      amount: "",
      source: "payslip",
      gross: "70 000",
      benefits: "500",
      deductions: "1 400",
      taxKind: "table",
      taxAmount: "20 000",
      ...overrides,
    });

  test("reads the payslip; the amount is left to the API", () => {
    const result = readItem(payslipDraft({ cadence: "yearly" }));

    expect(result.ok && result.input).toMatchObject({
      kind: "income",
      cadence: "monthly",
      amountOre: 4_860_000,
      payslip: {
        grossOre: 7_000_000,
        benefitsInKindOre: 50_000,
        deductionsOre: 140_000,
        tax: { kind: "table", ore: 2_000_000 },
      },
    });
  });

  test("reads a percentage, and blanks as nothing", () => {
    const result = readItem(
      payslipDraft({ benefits: "", deductions: "", taxKind: "percent", taxRate: "32,5" }),
    );

    expect(result.ok && result.input.payslip).toEqual({
      grossOre: 7_000_000,
      benefitsInKindOre: 0,
      deductionsOre: 0,
      tax: { kind: "percent", rateBp: 3_250 },
    });
  });

  test("says which payslip field is wrong", () => {
    expect(readItem(payslipDraft({ gross: "", taxKind: "percent", taxRate: "abc" }))).toEqual({
      ok: false,
      errors: { gross: "Enter an amount.", taxRate: "Enter a percentage, like 32 or 32,5." },
    });
  });

  test("refuses a payslip that pays out nothing", () => {
    const result = readItem(payslipDraft({ deductions: "60 000" }));

    expect(!result.ok && result.errors.payslip).toBe(
      "Tax and deductions leave nothing to pay out.",
    );
  });

  test("a payslip is only for income", () => {
    const result = readItem(payslipDraft({ kind: "cost", amount: "1 000" }));

    expect(result.ok && result.input.payslip).toBeNull();
  });

  test("round-trips through draftOf", () => {
    const result = readItem(payslipDraft({}));

    expect(result.ok).toBe(true);

    if (result.ok) {
      const item = {
        id: 1,
        ...result.input,
        category: null,
        end: null,
        payslip: result.input.payslip as Payslip,
      };

      expect(readItem(draftOf(item))).toEqual(result);
    }
  });
});
