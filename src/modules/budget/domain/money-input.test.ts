import { describe, expect, test } from "vite-plus/test";
import { kr, parseKroner } from "./money.js";
import { caretAfterFormat, formatWhileTyping, toInputValue } from "./money-input.js";

describe("formatWhileTyping", () => {
  test("groups thousands", () => {
    expect(formatWhileTyping("62000")).toBe("62 000");
    expect(formatWhileTyping("1234567")).toBe("1 234 567");
    expect(formatWhileTyping("999")).toBe("999");
  });

  test("regroups a number that already had separators", () => {
    // Deleting a digit from "62 000" leaves "6 000" → must not stay "6 2000"-shaped.
    expect(formatWhileTyping("62 00")).toBe("6 200");
  });

  test("shows the decimal separator as a comma and leaves the fraction ungrouped", () => {
    expect(formatWhileTyping("1234.5")).toBe("1 234,5");
    expect(formatWhileTyping("1234,")).toBe("1 234,");
  });

  test("keeps only the first decimal separator", () => {
    expect(formatWhileTyping("1,2,3")).toBe("1,23");
  });

  test("drops characters that cannot be part of an amount", () => {
    expect(formatWhileTyping("12a3kr")).toBe("123");
  });

  test("keeps a leading minus so validation can refuse it with a message", () => {
    expect(formatWhileTyping("-5000")).toBe("-5 000");
    expect(formatWhileTyping("-")).toBe("-");
  });

  test("leaves an empty field empty", () => {
    expect(formatWhileTyping("")).toBe("");
  });

  test("produces text parseKroner reads back exactly", () => {
    expect(parseKroner(formatWhileTyping("1234567,89"))).toEqual({
      kind: "amount",
      ore: 123_456_789,
    });
  });
});

describe("caretAfterFormat", () => {
  test("stays after the digit just typed when a separator is inserted before it", () => {
    // "6200|" + "0" → raw "62000" with the caret at 5 → "62 000", caret at the end (6).
    expect(caretAfterFormat("62000", 5, "62 000")).toBe(6);
  });

  test("stays in the middle when typing into the middle of a number", () => {
    // "1 2|34" + "9" → raw "1 29|34" → formatted "12 934": two digits passed... three now.
    const raw = "1 2934";
    expect(caretAfterFormat(raw, 4, formatWhileTyping(raw))).toBe(4);
  });

  test("stays put when a deletion removes a separator", () => {
    // "62 0|00" minus a "0" → raw "62 |00" (caret 3) → "6 200": two digits before → 3.
    expect(caretAfterFormat("62 00", 3, "6 200")).toBe(3);
  });

  test("handles a caret at the very start", () => {
    expect(caretAfterFormat("5000", 0, "5 000")).toBe(0);
  });

  test("stays after a decimal comma just typed, so the øre go after it", () => {
    // "7 968|" + "," → caret after the comma (6), not before it (5).
    expect(caretAfterFormat("7 968,", 6, "7 968,")).toBe(6);
  });

  test("takes a typed point as the comma and stays after it", () => {
    expect(caretAfterFormat("7 968.", 6, "7 968,")).toBe(6);
  });

  test("stays after the comma when the last øre digit is deleted", () => {
    // "7 968,8|" backspace → raw "7 968," with the caret at 6.
    expect(caretAfterFormat("7 968,", 6, "7 968,")).toBe(6);
  });

  test("keeps the caret after the øre typed one by one", () => {
    let value = "";
    let caret = 0;

    for (const key of "7968,81") {
      const raw = value.slice(0, caret) + key + value.slice(caret);
      const formatted = formatWhileTyping(raw);
      caret = caretAfterFormat(raw, caret + 1, formatted);
      value = formatted;
    }

    expect(value).toBe("7 968,81");
    expect(caret).toBe(value.length);
  });
});

describe("toInputValue", () => {
  test("shows whole kroner without decimals", () => {
    expect(toInputValue(kr(62_000))).toBe("62 000");
  });

  test("keeps meaningful decimals and drops trailing zeros", () => {
    expect(toInputValue(123_450)).toBe("1 234,5");
    expect(toInputValue(123_405)).toBe("1 234,05");
  });

  test("is empty for nothing recorded, but shows a recorded zero", () => {
    expect(toInputValue(null)).toBe("");
    expect(toInputValue(0)).toBe("0");
  });

  test("round-trips through parseKroner", () => {
    for (const ore of [0, 1, 99, kr(45_000), 123_456_789]) {
      expect(parseKroner(toInputValue(ore))).toEqual({ kind: "amount", ore });
    }
  });
});
