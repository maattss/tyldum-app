import type { Ore } from "./money.js";

/**
 * Display helpers for amount fields: grouping thousands as the user types.
 *
 * This is a convenience layer only. What is sent to the API always goes through
 * parseKroner(), which accepts both the grouped and ungrouped forms, so nothing here is
 * load-bearing for correctness.
 */

const GROUP = " ";

/**
 * Reformat a field's raw text with thousands grouped: "62000" → "62 000".
 *
 * Keeps only digits, one decimal separator (shown as a comma) and a leading minus, so a
 * stray letter simply does not appear rather than producing an error mid-keystroke.
 */
export function formatWhileTyping(raw: string): string {
  const cleaned = raw.replace(/[^\d.,-]/g, "");
  const negative = cleaned.startsWith("-");
  const unsigned = cleaned.replaceAll("-", "");

  if (unsigned === "") {
    return negative ? "-" : "";
  }

  // The first separator typed is the decimal point; any later ones are dropped.
  const separator = unsigned.search(/[.,]/);
  const whole = separator === -1 ? unsigned : unsigned.slice(0, separator);
  const fraction = separator === -1 ? null : unsigned.slice(separator + 1).replace(/[.,]/g, "");

  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP);

  return `${negative ? "-" : ""}${grouped}${fraction === null ? "" : `,${fraction}`}`;
}

/**
 * Where the caret belongs after reformatting, so typing mid-number does not jump to the end.
 *
 * Counted in digits rather than characters: separators move as the number grows, so a
 * character offset means nothing after a reformat. Take the digits left of the caret in
 * the old text, then walk the new text until that many digits have been passed.
 */
export function caretAfterFormat(raw: string, caret: number, formatted: string): number {
  const digitsBefore = (raw.slice(0, caret).match(/\d/g) ?? []).length;

  if (digitsBefore === 0) {
    // Nothing but a sign or separator before the caret: keep it just after those.
    return Math.min(caret, formatted.search(/\d|$/));
  }

  let seen = 0;

  for (let position = 0; position < formatted.length; position++) {
    if (/\d/.test(formatted.charAt(position)) && ++seen === digitsBefore) {
      return position + 1;
    }
  }

  return formatted.length;
}

/**
 * A stored amount as a field's starting text: 6 200 000 øre → "62 000", 123 450 → "1 234,5".
 *
 * Trailing zero decimals are dropped, so whole-krone amounts (nearly all of them) show
 * without a ",00" the user never typed.
 */
export function toInputValue(ore: Ore | null): string {
  if (ore === null) {
    return "";
  }

  const sign = ore < 0 ? "-" : "";
  const absolute = Math.abs(ore);
  const fraction = String(absolute % 100)
    .padStart(2, "0")
    .replace(/0+$/, "");

  return formatWhileTyping(
    `${sign}${Math.floor(absolute / 100)}${fraction === "" ? "" : `,${fraction}`}`,
  );
}
