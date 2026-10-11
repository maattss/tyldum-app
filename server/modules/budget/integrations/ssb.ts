import { z } from "zod";
import { SSB_HOUSING_TYPES, SSB_REGIONS } from "../../../../src/modules/budget/domain/estimate.js";

export type IndexRow = {
  region: string;
  housingType: string;
  year: number;
  quarter: number;
  value: number;
};

const TABLE_URL = "https://data.ssb.no/api/v0/no/table/07221";

/** The parts of a json-stat2 response this parser relies on. */
const jsonStat = z.object({
  id: z.array(z.string()),
  size: z.array(z.number()),
  dimension: z.record(
    z.string(),
    z.object({ category: z.object({ index: z.record(z.string(), z.number()) }) }),
  ),
  value: z.array(z.number().nullable()),
});

/**
 * Every quarter of SSB's price index for used homes, for every region and housing type.
 *
 * Open data: no key, no sign-up. About 6 600 numbers, small enough to fetch whole.
 */
export async function fetchHousePriceIndex(fetchImpl: typeof fetch = fetch): Promise<IndexRow[]> {
  const response = await fetchImpl(TABLE_URL, {
    method: "POST",
    // The cron waits for it; a stuck request should not hold the function to its limit.
    signal: AbortSignal.timeout(30_000),
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: [
        selectAll("Region", Object.keys(SSB_REGIONS)),
        selectAll("Boligtype", Object.keys(SSB_HOUSING_TYPES)),
        // The plain index, not the seasonally adjusted one: it reflects prices actually paid.
        selectAll("ContentsCode", ["Boligindeks"]),
        { code: "Tid", selection: { filter: "all", values: ["*"] } },
      ],
      response: { format: "json-stat2" },
    }),
  });

  if (!response.ok) {
    throw new Error(`SSB answered ${response.status}`);
  }

  return parseHousePriceIndex(await response.json());
}

function selectAll(code: string, values: string[]) {
  return { code, selection: { filter: "item", values } };
}

/**
 * Flatten a json-stat2 cube into one row per region, housing type and quarter.
 *
 * json-stat2 stores the numbers as one flat array in row-major order over the dimensions
 * listed in `id`, each dimension's categories numbered by `index`. Missing cells are null
 * and are skipped rather than read as zero.
 */
export function parseHousePriceIndex(body: unknown): IndexRow[] {
  const cube = jsonStat.parse(body);
  const categories = cube.id.map((dimension) => {
    const index = cube.dimension[dimension]?.category.index ?? {};

    return Object.entries(index)
      .sort(([, a], [, b]) => a - b)
      .map(([code]) => code);
  });

  const rows: IndexRow[] = [];

  cube.value.forEach((value, flatIndex) => {
    if (value === null) {
      return;
    }

    // Decode the flat position into one category per dimension, last dimension fastest.
    let rest = flatIndex;
    const cell: Record<string, string> = {};

    for (let d = cube.id.length - 1; d >= 0; d--) {
      const size = cube.size[d] ?? 1;
      cell[cube.id[d] ?? ""] = categories[d]?.[rest % size] ?? "";
      rest = Math.floor(rest / size);
    }

    const quarter = /^(\d{4})K([1-4])$/.exec(cell.Tid ?? "");

    if (quarter === null || !cell.Region || !cell.Boligtype) {
      return;
    }

    rows.push({
      region: cell.Region,
      housingType: cell.Boligtype,
      year: Number(quarter[1]),
      quarter: Number(quarter[2]),
      value,
    });
  });

  return rows;
}
