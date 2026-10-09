import type { AssetInput, CashFlowInput } from "../src/modules/budget/contract.js";
import { kr } from "../src/modules/budget/domain/money.js";
import { addMonths, type YearMonth } from "../src/modules/budget/domain/year-month.js";

export type DemoAsset = AssetInput & {
  /** Value per month, oldest first; null leaves the month unrecorded. */
  values: (number | null)[];
};

export type DemoData = {
  months: YearMonth[];
  cashFlow: (CashFlowInput | null)[];
  assets: DemoAsset[];
};

/**
 * Plausible, deterministic demo data for the months ending at `end`.
 *
 * Deliberately uneven: some months have no cash flow and some assets are only valued now
 * and then, so the charts show gaps and carry-forward the way real use does.
 */
export function demoData(end: YearMonth, count = 18): DemoData {
  const months = Array.from({ length: count }, (_, index) => addMonths(end, index - (count - 1)));
  const wobble = (index: number, size: number) => ((index * 7919) % 11) - 5 * size;

  const valued = (every: number, value: (index: number) => number) =>
    months.map((_, index) =>
      index % every === 0 || index === count - 1 ? kr(Math.round(value(index))) : null,
    );

  return {
    months,
    cashFlow: months.map((_, index) =>
      // Two months never entered, as happens.
      index === 4 || index === 11
        ? null
        : {
            incomeOre: kr(52_000 + (index >= 12 ? 3_000 : 0) + wobble(index, 0) * 100),
            spendingOre: kr(34_000 + Math.abs(wobble(index, 1)) * 900),
          },
    ),
    assets: [
      { name: "Sparekonto", type: "bank_account", values: valued(1, (i) => 80_000 + i * 9_500) },
      {
        name: "Brukskonto",
        type: "bank_account",
        values: valued(1, (i) => 15_000 + (i % 3) * 4_000),
      },
      { name: "Leiligheten", type: "property", values: valued(6, (i) => 4_100_000 + i * 15_000) },
      {
        name: "Indeksfond",
        type: "stock",
        values: valued(1, (i) => 60_000 + i * 6_000 + (i % 4) * 3_000),
      },
      { name: "Bil", type: "car", values: valued(3, (i) => 180_000 - i * 3_500) },
      { name: "Boliglån", type: "mortgage", values: valued(1, (i) => 3_300_000 - i * 8_200) },
      {
        name: "Kredittkort",
        type: "credit_card",
        values: valued(1, (i) => 4_000 + (i % 5) * 1_800),
      },
    ],
  };
}
