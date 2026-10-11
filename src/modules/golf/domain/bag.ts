import type { Localized } from "../../../lib/i18n/locale.js";

export type Club = {
  id: string;
  name: Localized;
  model: string;
  /** Carry in metres; null for the putter. */
  carry: number | null;
};

/** A gap this wide or wider between two clubs is worth a look. */
export const WIDE_GAP = 20;

/** Two clubs this close or closer nearly do the same job. */
export const NARROW_GAP = 5;

/**
 * The carry gap from each club to the next shorter one, in the bag's order (longest
 * first); clubs without a carry are skipped.
 */
export function carryGaps(clubs: Club[]): { from: Club; to: Club; metres: number }[] {
  const measured = clubs.filter((club) => club.carry !== null);

  return measured.slice(0, -1).map((from, index) => {
    const to = measured[index + 1]!;

    return { from, to, metres: from.carry! - to.carry! };
  });
}
