import { describe, expect, test } from "vite-plus/test";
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
      const item = { id: 1, ...result.input, category: "housing" as const, end: null };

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
