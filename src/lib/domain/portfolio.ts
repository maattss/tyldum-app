import { type AssetType, assetType } from "./asset-type.js";
import type { Ore } from "./money.js";
import { type YearMonth, monthKey } from "./year-month.js";

export type RecordedValue = YearMonth & { ore: Ore };

export type PortfolioAsset = {
  id: number;
  name: string;
  type: AssetType;
  values: readonly RecordedValue[];
};

export type AllocationSlice = {
  type: AssetType;
  label: string;
  ore: Ore;
  seriesSlot: number;
};

/**
 * What an asset was worth in a month, carrying the last recorded value forward.
 *
 * A recorded value is a standing claim about worth, not a statement about one calendar
 * month: a house valued in March is still worth roughly that in August. Reading only the
 * exact month made net worth collapse to zero on the first of every month.
 *
 * Forward only, never backward. Before its first recorded value an asset did not exist as
 * far as Saldo knows, so the honest answer is zero; back-filling would make a house bought
 * in June look owned all year.
 *
 * Independent of the order `values` arrive in, so no caller has to remember to sort.
 */
export function valueAt(asset: PortfolioAsset, at: YearMonth): Ore {
  const target = monthKey(at);
  let best: RecordedValue | undefined;

  for (const value of asset.values) {
    const key = monthKey(value);

    if (key <= target && (best === undefined || key > monthKey(best))) {
      best = value;
    }
  }

  return best?.ore ?? 0;
}

/**
 * The value actually recorded in one month, or null if none was.
 *
 * Deliberately not valueAt(). The month form prefills from this: a carried-forward figure
 * in an empty box would be saved back as though the user had typed it, and one unedited
 * visit to an old month would turn a guess into a record.
 */
export function recordedValueIn(asset: PortfolioAsset, at: YearMonth): Ore | null {
  const target = monthKey(at);

  return asset.values.find((value) => monthKey(value) === target)?.ore ?? null;
}

/**
 * Everything the user owns and owes, answering every net worth question from memory.
 *
 * The API loads assets with their values once; every figure on a page (tiles, twelve
 * chart points, allocation, group totals) is then computed here without another request.
 */
export class Portfolio {
  readonly all: readonly PortfolioAsset[];

  constructor(all: readonly PortfolioAsset[]) {
    this.all = all;
  }

  owned(): PortfolioAsset[] {
    return this.all.filter((asset) => !assetType(asset.type).isLiability);
  }

  owed(): PortfolioAsset[] {
    return this.all.filter((asset) => assetType(asset.type).isLiability);
  }

  ownedTotal(at: YearMonth): Ore {
    return sumAt(this.owned(), at);
  }

  owedTotal(at: YearMonth): Ore {
    return sumAt(this.owed(), at);
  }

  /** Can be negative: owing more than you own is ordinary early in a mortgage. */
  netWorth(at: YearMonth): Ore {
    return this.ownedTotal(at) - this.owedTotal(at);
  }

  /**
   * Whether anything had been recorded by this month.
   *
   * Separates "worth nothing" from "not measured yet", which a chart must draw as a gap
   * rather than a plunge to zero.
   */
  hasAnyValueBy(at: YearMonth): boolean {
    const target = monthKey(at);

    return this.all.some((asset) => asset.values.some((value) => monthKey(value) <= target));
  }

  /**
   * Net worth for each month of a window, null where nothing had been recorded yet.
   */
  netWorthSeries(window: readonly YearMonth[]): (Ore | null)[] {
    return window.map((at) => (this.hasAnyValueBy(at) ? this.netWorth(at) : null));
  }

  /**
   * This month's owned value grouped by type, largest first, for the allocation bar.
   *
   * Assets only: a part-to-whole chart mixing what you own with what you owe has no
   * meaningful whole. Empty types are left out rather than drawn as zero-width slices.
   */
  allocation(at: YearMonth): AllocationSlice[] {
    const slices = new Map<AssetType, AllocationSlice>();

    for (const asset of this.owned()) {
      const ore = valueAt(asset, at);

      if (ore <= 0) {
        continue;
      }

      const { label, seriesSlot } = assetType(asset.type);
      const slice = slices.get(asset.type) ?? { type: asset.type, label, ore: 0, seriesSlot };

      slice.ore += ore;
      slices.set(asset.type, slice);
    }

    return [...slices.values()].sort((a, b) => b.ore - a.ore);
  }
}

/**
 * The change between the two most recent recorded points of a series.
 *
 * Recorded, not adjacent: with a gap in the history, comparing against the slot before
 * would report the entire net worth as this month's gain.
 */
export function latestChange(series: readonly (Ore | null)[]): Ore | null {
  const recorded = series.filter((value): value is Ore => value !== null);
  const [previous, latest] = recorded.slice(-2);

  return previous === undefined || latest === undefined ? null : latest - previous;
}

function sumAt(assets: readonly PortfolioAsset[], at: YearMonth): Ore {
  return assets.reduce((total, asset) => total + valueAt(asset, at), 0);
}
