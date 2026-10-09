/**
 * Money in the budget is always an integer number of øre (1 kr = 100 øre).
 *
 * Integers make sums exact: 0.1 + 0.2 kr is 30 øre, not 0.30000000000000004 kr. Only
 * the edges convert, formatting on the way out and parseKroner() on the way in.
 *
 * Formatting is hand-rolled rather than Intl.NumberFormat("nb-NO"), whose output differs
 * between ICU versions (Node, browsers) and writes negatives with U+2212 rather than a
 * hyphen-minus that a user could type back in.
 */
export type Ore = number;

/** Non-breaking space, written as a code point because formatters inline the escape. */
export const NBSP = String.fromCharCode(0x00a0);

/** U+2212, the typographic minus the UI uses for owed amounts. */
export const MINUS_SIGN = String.fromCharCode(0x2212);

type Decimals = 0 | 1 | 2;

/**
 * An amount with its "kr" suffix: 45 000 kr.
 *
 * Non-breaking spaces throughout, so an amount never wraps mid-number.
 */
export function formatKr(ore: Ore, decimals: Decimals = 0): string {
  return `${formatNumber(ore, decimals)}${NBSP}kr`;
}

/**
 * An amount without a suffix, grouped in thousands, decimal comma: 1 234,50.
 *
 * Rounds half away from zero, as a person rounds (and as PHP's number_format did).
 */
export function formatNumber(ore: Ore, decimals: Decimals = 0): string {
  const scale = 10 ** decimals;
  const units = Math.round(Math.abs(ore) / 10 ** (2 - decimals));
  const whole = Math.floor(units / scale);
  const fraction = units % scale;

  let text = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

  if (decimals > 0) {
    text += `,${String(fraction).padStart(decimals, "0")}`;
  }

  return ore < 0 && units !== 0 ? `-${text}` : text;
}

/**
 * The short form used on chart axes: 999, 45k, 1,2M, 15M.
 */
export function formatCompact(ore: Ore): string {
  const kroner = Math.abs(ore) / 100;

  let text: string;

  if (kroner >= 1_000_000) {
    text = `${(kroner / 1_000_000).toFixed(kroner < 10_000_000 ? 1 : 0).replace(".", ",")}M`;
  } else if (kroner >= 1_000) {
    text = `${Math.round(kroner / 1_000)}k`;
  } else {
    text = String(Math.round(kroner));
  }

  return ore < 0 && !/^0(,0)?$/.test(text) ? `-${text}` : text;
}

export type ParsedAmount = { kind: "empty" } | { kind: "amount"; ore: Ore } | { kind: "invalid" };

/**
 * Read an amount in kroner as a person types or pastes it.
 *
 * Accepts grouping spaces (including the non-breaking ones formatKr() emits), a decimal
 * comma, and the Norwegian "1.234,56" form. At most two decimals, since there is nothing
 * smaller than an øre to store.
 *
 * Nonsense is reported as invalid rather than coerced. Number("62 000") is NaN and
 * parseFloat("62 000") is 62, so a bare cast either fails or, worse, silently becomes a
 * different number.
 */
export function parseKroner(input: string): ParsedAmount {
  let value = input.trim();

  if (value === "") {
    return { kind: "empty" };
  }

  // \s covers every Unicode space separator, including non-breaking and narrow ones.
  value = value.replace(/\s/g, "");

  if (value.startsWith(MINUS_SIGN)) {
    value = `-${value.slice(1)}`;
  }

  // With both separators present and the comma last, the dots are grouping: "1.234,56".
  if (
    value.includes(",") &&
    value.includes(".") &&
    value.lastIndexOf(",") > value.lastIndexOf(".")
  ) {
    value = value.replaceAll(".", "");
  }

  value = value.replaceAll(",", ".");

  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);

  if (match === null) {
    return { kind: "invalid" };
  }

  const [, sign, whole = "", fraction = ""] = match;
  const ore = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));

  if (!Number.isSafeInteger(ore)) {
    return { kind: "invalid" };
  }

  return { kind: "amount", ore: sign === "-" ? -ore : ore };
}

/**
 * Whole kroner as øre, for literals in code and tests: kr(45_000).
 */
export function kr(kroner: number): Ore {
  return Math.round(kroner * 100);
}
