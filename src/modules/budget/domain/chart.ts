/**
 * Axis and proportion maths for the charts.
 *
 * Recharts draws the paths and turns nulls into gaps; what it does not decide is where
 * an axis should start and end, which is a product decision kept here so it is tested.
 */

/**
 * A y-axis domain that always contains zero and ends on round numbers.
 *
 * Net worth can be negative, so the domain is not assumed to start at zero, but it must
 * contain zero, otherwise an area fill reads as measured from an arbitrary floor.
 * Nulls ("not recorded") are ignored rather than counted as zero, which would stretch
 * the axis down to a value the series never had.
 */
export function niceDomain(values: readonly (number | null)[]): [number, number] {
  const present = values.filter((value): value is number => value !== null);
  const min = Math.min(0, ...present);
  const max = Math.max(0, ...present);

  if (min === 0 && max === 0) {
    return [0, 1];
  }

  const step = niceStep((max - min) / 4);

  // `|| 0` turns a -0 from Math.floor(-0) into 0, which toEqual and axis labels prefer.
  return [Math.floor(min / step) * step || 0, Math.ceil(max / step) * step || 0];
}

/**
 * Round a raw interval up to a human one: 1, 2, 2.5 or 5 times a power of ten.
 *
 * Ticks then land on numbers a reader recognises (0 / 5 000 / 10 000).
 */
export function niceStep(raw: number): number {
  if (!(raw > 0)) {
    return 1;
  }

  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalised = raw / magnitude;
  const factor = [1, 2, 2.5, 5].find((candidate) => normalised <= candidate) ?? 10;

  return factor * magnitude;
}

/**
 * Evenly spaced ticks across a domain, inclusive of both ends.
 */
export function ticks([min, max]: readonly [number, number], count = 4): number[] {
  if (count < 1 || min === max) {
    return [min];
  }

  const step = (max - min) / count;

  return Array.from({ length: count + 1 }, (_, index) => min + step * index);
}

/**
 * Each value's share of the total, between 0 and 1.
 *
 * Negatives are floored at zero: a part-to-whole chart cannot show a negative share, and
 * letting one through would shrink the total and overstate every other segment.
 */
export function shares(values: readonly number[]): number[] {
  const floored = values.map((value) => Math.max(0, value));
  const total = floored.reduce((sum, value) => sum + value, 0);

  return floored.map((value) => (total > 0 ? value / total : 0));
}

/** A sparkline's box, in pixels. */
export const SPARKLINE = { width: 96, height: 28, margin: 4 } as const;

/** The points inside the margins, the lowest value at the bottom; a flat series in the middle. */
export function sparklinePoints(values: readonly number[]): { x: number; y: number }[] {
  const { width: WIDTH, height: HEIGHT, margin: MARGIN } = SPARKLINE;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const width = WIDTH - 2 * MARGIN;
  const height = HEIGHT - 2 * MARGIN;
  const step = values.length > 1 ? width / (values.length - 1) : 0;

  return values.map((value, index) => ({
    x: MARGIN + index * step,
    y: high === low ? HEIGHT / 2 : MARGIN + ((high - value) / (high - low)) * height,
  }));
}
