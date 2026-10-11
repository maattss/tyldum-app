export type Club = {
  id: string;
  /** As the user named it; the default bag's names are in the language showing. */
  name: string;
  model: string;
  /** Carry in metres; null for the putter. */
  carry: number | null;
};

/** A gap this wide or wider between two clubs is worth a look. */
export const WIDE_GAP = 20;

/** Two clubs this close or closer nearly do the same job. */
export const NARROW_GAP = 5;

/** The longest carry a club can have, in metres. */
export const MAX_CARRY = 400;

/** The bag's order: longest carry first, clubs without one (the putter) last. */
export function sortBag(clubs: Club[]): Club[] {
  return clubs.toSorted((a, b) => (b.carry ?? -1) - (a.carry ?? -1));
}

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

/**
 * A carry as typed: a whole number of metres, or empty for none. Undefined when it is
 * neither.
 */
export function parseCarry(text: string): number | null | undefined {
  const trimmed = text.trim();

  if (trimmed === "") {
    return null;
  }

  const metres = Number(trimmed);

  return Number.isInteger(metres) && metres > 0 && metres <= MAX_CARRY ? metres : undefined;
}
