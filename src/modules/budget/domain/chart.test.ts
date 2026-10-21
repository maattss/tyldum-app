import { describe, expect, test } from "vite-plus/test";
import { niceDomain, niceStep, shares, sparklinePoints, ticks, zoomedDomain } from "./chart.js";

describe("niceDomain", () => {
  test("always contains zero", () => {
    // A baseline off-canvas makes an area fill look measured from an arbitrary floor.
    const [min, max] = niceDomain([500, 900]);
    expect(min).toBe(0);
    expect(max).toBeGreaterThanOrEqual(900);

    const [negativeMin, negativeMax] = niceDomain([-4000, -1000]);
    expect(negativeMax).toBe(0);
    expect(negativeMin).toBeLessThanOrEqual(-4000);
  });

  test("straddles zero when the data does", () => {
    const [min, max] = niceDomain([-2000, 5000]);

    expect(min).toBeLessThanOrEqual(-2000);
    expect(max).toBeGreaterThanOrEqual(5000);
  });

  test("gives an all-zero or empty series a usable domain", () => {
    expect(niceDomain([0, 0])).toEqual([0, 1]);
    expect(niceDomain([])).toEqual([0, 1]);
  });

  test("ignores nulls rather than counting them as zero", () => {
    expect(niceDomain([null, 900, null])).toEqual(niceDomain([900]));
  });
});

describe("zoomedDomain", () => {
  test("hugs the values on round numbers, leaving zero out", () => {
    expect(zoomedDomain([352_000, null, 398_500])).toEqual([340_000, 400_000]);
  });

  test("gives a flat or empty series a band", () => {
    expect(zoomedDomain([20_000, 20_000])).toEqual([19_800, 20_200]);
    expect(zoomedDomain([])).toEqual([0, 1]);
  });
});

describe("niceStep", () => {
  test("lands on numbers a reader recognises", () => {
    expect(niceStep(1)).toBe(1);
    expect(niceStep(1.5)).toBe(2);
    expect(niceStep(2.3)).toBe(2.5);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(7)).toBe(10);
    expect(niceStep(23_000)).toBe(25_000);
  });

  test("never returns zero for a degenerate input", () => {
    // A zero step would put every tick on the same line.
    expect(niceStep(0)).toBe(1);
    expect(niceStep(-5)).toBe(1);
    expect(niceStep(Number.NaN)).toBe(1);
  });
});

describe("ticks", () => {
  test("span the domain inclusively", () => {
    expect(ticks([0, 100], 4)).toEqual([0, 25, 50, 75, 100]);
  });
});

describe("shares", () => {
  test("are proportions of the total", () => {
    expect(shares([50, 30, 20])).toEqual([0.5, 0.3, 0.2]);
  });

  test("of an empty or all-zero input are zeros, not a division by zero", () => {
    expect(shares([])).toEqual([]);
    expect(shares([0, 0])).toEqual([0, 0]);
  });

  test("floor negatives so other shares are not overstated", () => {
    expect(shares([100, -50])).toEqual([1, 0]);
  });

  test("sum to one when there is any positive value", () => {
    const sum = shares([7, 11, 3, 0]).reduce((total, share) => total + share, 0);

    expect(sum).toBeCloseTo(1);
  });
});

describe("sparklinePoints", () => {
  test("spans the box inside the margins, the highest value at the top", () => {
    expect(sparklinePoints([100, 300, 200])).toEqual([
      { x: 4, y: 24 },
      { x: 48, y: 4 },
      { x: 92, y: 14 },
    ]);
  });

  test("a flat series runs through the middle", () => {
    expect(sparklinePoints([5, 5]).map(({ y }) => y)).toEqual([14, 14]);
  });
});
