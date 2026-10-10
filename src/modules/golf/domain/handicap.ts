/**
 * A handicap as typed: "18,4", "18.4" or "+1.2" (a plus handicap, stored negative). Empty
 * is null; anything else, or out of range, is undefined.
 */
export function parseHandicap(text: string): number | null | undefined {
  const trimmed = text.trim().replace(",", ".");

  if (trimmed === "") {
    return null;
  }

  const match = /^(\+)?(\d{1,2})(\.\d)?$/.exec(trimmed);

  if (match === null) {
    return undefined;
  }

  const value = Number(`${match[2]}${match[3] ?? ""}`) * (match[1] ? -1 : 1);

  return value >= -10 && value <= 54 ? value : undefined;
}

/** "+1.2" for a plus handicap, "18.4" otherwise, in the language's number format. */
export function formatHandicap(handicap: number, locale: "en" | "no"): string {
  const text = new Intl.NumberFormat(locale === "no" ? "nb-NO" : "en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.abs(handicap));

  return handicap < 0 ? `+${text}` : text;
}
