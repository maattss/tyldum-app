export type Club = {
  id: string;
  /** As the user named it; the default bag's names are in the language showing. */
  name: string;
  model: string;
  /** Carry in metres with a full swing; null for the putter. */
  carry: number | null;
  /** A wedge's carry with a half and a three-quarter swing; absent or null for other clubs. */
  half?: number | null;
  threeQuarter?: number | null;
};

export type Swing = "half" | "threeQuarter" | "full";

/** One distance a wedge covers: the club, the swing and its carry. */
export type Shot = { club: Club; swing: Swing; metres: number };

/** A gap this wide or wider between two clubs is worth a look. */
export const WIDE_GAP = 20;

/** Two clubs this close or closer nearly do the same job. */
export const NARROW_GAP = 5;

/** On the short-distance ladder, a gap this wide or wider leaves a distance uncovered. */
export const WIDE_SHORT_GAP = 15;

/** The most clubs the Rules of Golf allow in the bag, the putter included (Rule 4.1b). */
export const MAX_CLUBS = 14;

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

/** Whether a club has partial-swing carries, which makes it a wedge here. */
export function hasPartials(club: Pick<Club, "half" | "threeQuarter">): boolean {
  return (club.half ?? null) !== null || (club.threeQuarter ?? null) !== null;
}

/**
 * Every distance the wedges cover, longest first: each wedge's half, three-quarter and
 * full swing. Empty when no club has partial carries.
 */
export function wedgeShots(clubs: Club[]): Shot[] {
  const shots = clubs.filter(hasPartials).flatMap((club) =>
    (
      [
        ["full", club.carry],
        ["threeQuarter", club.threeQuarter ?? null],
        ["half", club.half ?? null],
      ] as const
    )
      .filter((entry): entry is [Swing, number] => entry[1] !== null)
      .map(([swing, metres]) => ({ club, swing, metres })),
  );

  return shots.toSorted((a, b) => b.metres - a.metres);
}

/**
 * Whether a wedge's carries are in order: a half swing shorter than a three-quarter one,
 * and both shorter than the full swing, which they need.
 */
export function partialsInOrder(club: Pick<Club, "carry" | "half" | "threeQuarter">): boolean {
  const ladder = [club.half ?? null, club.threeQuarter ?? null, club.carry].filter(
    (metres) => metres !== null,
  );

  return (
    (!hasPartials(club) || club.carry !== null) &&
    ladder.every((metres, index) => index === 0 || metres > ladder[index - 1]!)
  );
}
