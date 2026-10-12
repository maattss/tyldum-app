import { type HoldingsInput, holdingsInput } from "@/modules/budget/contract";
import { formatNumber, type Ore, parseKroner } from "@/modules/budget/domain/money";
import { MESSAGES, type Result } from "./month";

/** One line of the bank's list as typed: units may be blank for a fund shown in kroner. */
export type HoldingDraft = { name: string; units: string; cost: string; value: string };

export type HoldingsDraft = { valuedOn: string; rows: HoldingDraft[] };

export type HoldingErrors = Partial<Record<keyof HoldingDraft, string>>;

export type HoldingsErrors = { valuedOn?: string; rows: HoldingErrors[] };

export const UNITS_MESSAGE = "Enter a number of units, or leave this blank.";

export const emptyHolding = (): HoldingDraft => ({ name: "", units: "", cost: "", value: "" });

/** The saved holdings as they would be typed, to edit from. */
export function draftOf(
  holdings: readonly (HoldingsInput["holdings"][number] & { valuedOn: string })[],
  today: string,
): HoldingsDraft {
  return {
    valuedOn: holdings[0]?.valuedOn ?? today,
    rows:
      holdings.length === 0
        ? [emptyHolding()]
        : holdings.map((holding) => ({
            name: holding.name,
            units: holding.units === null ? "" : String(holding.units).replace(".", ","),
            cost: formatNumber(holding.costBasisOre, holding.costBasisOre % 100 === 0 ? 0 : 2),
            value: formatNumber(holding.valueOre, holding.valueOre % 100 === 0 ? 0 : 2),
          })),
  };
}

/** Units as typed ("1 681", "12,5"); null when blank, NaN when not a number. */
function unitsFrom(typed: string): number | null {
  const trimmed = typed.replace(/\s/g, "").replace(",", ".");

  return trimmed === "" ? null : /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function amountFrom(typed: string): Ore | string {
  const parsed = parseKroner(typed);

  return parsed.kind === "amount"
    ? parsed.ore < 0
      ? MESSAGES.negative
      : parsed.ore
    : parsed.kind === "empty"
      ? MESSAGES.required
      : MESSAGES.notANumber;
}

/**
 * Every line of the list checked, then the whole with the API's own schema. A line left
 * entirely blank is dropped, so the editor can always offer an empty line to fill in.
 */
export function readHoldings(draft: HoldingsDraft): Result<HoldingsInput, HoldingsErrors> {
  const rows = draft.rows.filter((row) => Object.values(row).some((typed) => typed.trim() !== ""));
  const errors: HoldingsErrors = { rows: rows.map(() => ({})) };
  const holdings: HoldingsInput["holdings"] = [];

  rows.forEach((row, index) => {
    const rowErrors = errors.rows[index] ?? {};
    const units = unitsFrom(row.units);
    const cost = amountFrom(row.cost);
    const value = amountFrom(row.value);

    if (row.name.trim() === "") rowErrors.name = "Give it a name.";
    if (Number.isNaN(units) || units === 0) rowErrors.units = UNITS_MESSAGE;
    if (typeof cost === "string") rowErrors.cost = cost;
    if (typeof value === "string") rowErrors.value = value;

    if (typeof cost === "number" && typeof value === "number") {
      holdings.push({ name: row.name, units, costBasisOre: cost, valueOre: value });
    }
  });

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.valuedOn)) {
    errors.valuedOn = "Enter a date.";
  }

  if (errors.valuedOn !== undefined || errors.rows.some((row) => Object.keys(row).length > 0)) {
    return { ok: false, errors };
  }

  const parsed = holdingsInput.safeParse({ valuedOn: draft.valuedOn, holdings });

  if (parsed.success) {
    return { ok: true, input: parsed.data };
  }

  for (const issue of parsed.error.issues) {
    const [, index, field] = issue.path;

    if (issue.path[0] === "valuedOn") {
      errors.valuedOn ??= issue.message;
    } else if (typeof index === "number" && field === "name") {
      (errors.rows[index] ??= {}).name ??= issue.message;
    }
  }

  return { ok: false, errors };
}
