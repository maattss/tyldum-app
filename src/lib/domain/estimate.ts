import type { Ore } from "./money.js";
import { monthKey, type YearMonth } from "./year-month.js";

/**
 * Automatic estimates of what an asset is worth between the values the user records.
 *
 * Every estimate starts from the last value the user recorded and moves it forward:
 * a home with the regional house price index, a car by a fixed yearly depreciation.
 * Estimates are computed when shown and never stored, so a guess can never turn into a
 * recorded value; the next value the user records simply becomes the new starting point.
 */

/** SSB table 07221 regions. */
export const SSB_REGIONS = {
  TOTAL: "Whole country",
  "001": "Oslo incl. Bærum",
  "002": "Stavanger",
  "003": "Bergen",
  "004": "Trondheim",
  "005": "Akershus excl. Bærum",
  "006": "Østfold, Buskerud, Vestfold and Telemark",
  "007": "Innlandet",
  "008": "Agder and Rogaland excl. Stavanger",
  "009": "Møre og Romsdal and Vestland excl. Bergen",
  "010": "Trøndelag excl. Trondheim",
  "011": "Northern Norway",
} as const;

/** SSB table 07221 housing types. */
export const SSB_HOUSING_TYPES = {
  "00": "All housing types",
  "01": "Detached house",
  "02": "Semi-detached or row house",
  "03": "Apartment",
} as const;

export type SsbRegion = keyof typeof SSB_REGIONS;
export type SsbHousingType = keyof typeof SSB_HOUSING_TYPES;

export type Estimator =
  | { kind: "house_index"; region: SsbRegion; housingType: SsbHousingType }
  /** annualRateBp in basis points: 1200 is 12 % a year. */
  | { kind: "depreciation"; annualRateBp: number };

/** One quarter of a price index. */
export type IndexPoint = { year: number; quarter: number; value: number };

/** Index series by `${region}:${housingType}`, oldest first. */
export type IndexSeries = ReadonlyMap<string, readonly IndexPoint[]>;

export function seriesKey(region: SsbRegion, housingType: SsbHousingType): string {
  return `${region}:${housingType}`;
}

export type Valuation = {
  ore: Ore;
  /**
   * recorded: typed for this month. carried: an earlier recorded value, unchanged.
   * estimated: an earlier recorded value moved forward by an estimator. none: nothing yet.
   */
  source: "recorded" | "carried" | "estimated" | "none";
};

type Recorded = YearMonth & { ore: Ore };

/**
 * What an asset is worth in a month, given its recorded values and optional estimator.
 */
export function valuation(
  values: readonly Recorded[],
  at: YearMonth,
  estimator: Estimator | null,
  indexes: IndexSeries,
): Valuation {
  const base = latestRecordedBy(values, at);

  if (base === undefined) {
    return { ore: 0, source: "none" };
  }

  if (monthKey(base) === monthKey(at)) {
    return { ore: base.ore, source: "recorded" };
  }

  const factor = estimator === null ? null : growthFactor(estimator, base, at, indexes);

  if (factor === null) {
    return { ore: base.ore, source: "carried" };
  }

  return { ore: Math.round(base.ore * factor), source: "estimated" };
}

/**
 * How much a value recorded in `from` has grown (or shrunk) by `to`, or null when the
 * estimator has nothing to go on (an index series not loaded yet, or no index for the
 * starting quarter), in which case the value is simply carried forward.
 */
export function growthFactor(
  estimator: Estimator,
  from: YearMonth,
  to: YearMonth,
  indexes: IndexSeries,
): number | null {
  if (estimator.kind === "depreciation") {
    const years = (monthKey12(to) - monthKey12(from)) / 12;

    return (1 - estimator.annualRateBp / 10_000) ** years;
  }

  const series = indexes.get(seriesKey(estimator.region, estimator.housingType)) ?? [];
  const start = indexAt(series, from);
  const end = indexAt(series, to);

  return start === undefined || end === undefined ? null : end / start;
}

/**
 * The index for the quarter a month falls in, or the latest published before it.
 *
 * SSB publishes quarterly and a few weeks after the quarter ends, so for the current
 * month the most recent quarter is used: an estimate that lags the market slightly
 * rather than one that invents a trend.
 */
export function indexAt(series: readonly IndexPoint[], at: YearMonth): number | undefined {
  const target = at.year * 10 + Math.ceil(at.month / 3);
  let best: IndexPoint | undefined;

  for (const point of series) {
    const key = point.year * 10 + point.quarter;

    if (key <= target && (best === undefined || key > best.year * 10 + best.quarter)) {
      best = point;
    }
  }

  return best?.value;
}

function latestRecordedBy(values: readonly Recorded[], at: YearMonth): Recorded | undefined {
  let best: Recorded | undefined;

  for (const value of values) {
    if (
      monthKey(value) <= monthKey(at) &&
      (best === undefined || monthKey(value) > monthKey(best))
    ) {
      best = value;
    }
  }

  return best;
}

/** Months since year zero, so differences across years are plain subtraction. */
function monthKey12({ year, month }: YearMonth): number {
  return year * 12 + month;
}
