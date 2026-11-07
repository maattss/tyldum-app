/**
 * The baby's heart rate, typical beats per minute, at a gestational age in weeks (6+3 is
 * 6.43). It climbs from about 110 at 5 weeks to about 170 at 9–10, then falls: about 150
 * at 14 weeks, 140 at 20 and 130 at term (Radiopaedia, "Fetal heart rate in the first and
 * second trimester"; the Fetal Medicine Foundation gives the same rise and fall). Every
 * baby is its own, so the page says "about". Before 6 weeks a scan seldom shows it, so
 * none.
 */
const POINTS: [weeks: number, bpm: number][] = [
  [5, 110],
  [9.5, 170],
  [14, 150],
  [20, 140],
  [40, 130],
];

export function heartRateAt(gestationalWeeks: number): number | null {
  if (gestationalWeeks < 6) {
    return null;
  }

  for (let index = 1; index < POINTS.length; index++) {
    const [toWeeks, toBpm] = POINTS[index]!;

    if (gestationalWeeks <= toWeeks) {
      const [fromWeeks, fromBpm] = POINTS[index - 1]!;
      const share = (gestationalWeeks - fromWeeks) / (toWeeks - fromWeeks);

      return Math.round((fromBpm + (toBpm - fromBpm) * share) / 5) * 5;
    }
  }

  return POINTS.at(-1)![1];
}
