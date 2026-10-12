import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { AssetInput, MonthValuesInput } from "../../../../src/modules/budget/contract.js";
import type { PortfolioAsset } from "../../../../src/modules/budget/domain/portfolio.js";
import type { YearMonth } from "../../../../src/modules/budget/domain/year-month.js";
import type { Database } from "../../../db/database.js";
import { assets, assetValues } from "../schema.js";

const assetColumns = {
  id: assets.id,
  name: assets.name,
  type: assets.type,
  ownershipShareBp: assets.ownershipShareBp,
};

/**
 * Every asset the user has, with its full value history, ordered by name.
 *
 * Two queries whatever the asset count, the eager-loading shape that avoids an N+1: one
 * for the assets, one for all their values. Everything a page shows is then computed in
 * memory by Portfolio.
 */
export async function listPortfolio(db: Database, userId: string): Promise<PortfolioAsset[]> {
  const rows = await db
    .select(assetColumns)
    .from(assets)
    .where(eq(assets.userId, userId))
    // Case-insensitive, as a person reads a list. Postgres sorts "bil" after "Hus" otherwise.
    .orderBy(asc(sql`lower(${assets.name})`), asc(assets.id));

  if (rows.length === 0) {
    return [];
  }

  const values = await db
    .select({
      assetId: assetValues.assetId,
      year: assetValues.year,
      month: assetValues.month,
      ore: assetValues.valueOre,
    })
    .from(assetValues)
    .where(
      inArray(
        assetValues.assetId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(assetValues.year), asc(assetValues.month));

  return rows.map((row) => ({
    ...row,
    values: values
      .filter((value) => value.assetId === row.id)
      .map(({ year, month, ore }) => ({ year, month, ore })),
  }));
}

export async function createAsset(
  db: Database,
  userId: string,
  input: AssetInput,
): Promise<PortfolioAsset> {
  const [created] = await db
    .insert(assets)
    .values({ userId, ...input })
    .returning(assetColumns);

  if (created === undefined) {
    throw new Error("Insert returned no row");
  }

  return { ...created, values: [] };
}

/**
 * Rename, re-type or re-share an asset. Returns false if the user has no asset with that id.
 *
 * "Not yours" and "does not exist" deliberately look the same, so ids belonging to
 * someone else cannot be probed for.
 */
export async function updateAsset(
  db: Database,
  userId: string,
  assetId: number,
  input: AssetInput,
): Promise<boolean> {
  const updated = await db
    .update(assets)
    .set(input)
    .where(and(eq(assets.id, assetId), eq(assets.userId, userId)))
    .returning({ id: assets.id });

  return updated.length > 0;
}

/**
 * Delete an asset and, by cascade, its history. Returns false if the user has no such asset.
 */
export async function deleteAsset(db: Database, userId: string, assetId: number): Promise<boolean> {
  const deleted = await db
    .delete(assets)
    .where(and(eq(assets.id, assetId), eq(assets.userId, userId)))
    .returning({ id: assets.id });

  return deleted.length > 0;
}

/**
 * Record one month's values for several assets at once: the month form's save.
 *
 * A number is stored (replacing any earlier value for that month); null deletes the
 * month's value, so blanking a field removes the record rather than storing a zero.
 *
 * All or nothing. Every asset id must belong to the user, or nothing is written and
 * "unknown_asset" is returned; a crafted request cannot write into someone else's asset
 * by naming its id. The ownership check and the writes share one transaction.
 */
export async function saveMonthValues(
  db: Database,
  userId: string,
  at: YearMonth,
  values: MonthValuesInput["values"],
): Promise<"saved" | "unknown_asset"> {
  if (values.length === 0) {
    return "saved";
  }

  const assetIds = values.map((value) => value.assetId);

  return db.transaction(async (tx) => {
    const owned = await tx
      .select({ id: assets.id })
      .from(assets)
      .where(and(eq(assets.userId, userId), inArray(assets.id, assetIds)));

    if (owned.length !== new Set(assetIds).size) {
      return "unknown_asset";
    }

    const recorded = values.flatMap(({ assetId, ore }) =>
      ore === null ? [] : [{ assetId, ...at, valueOre: ore }],
    );
    const blanked = values.flatMap(({ assetId, ore }) => (ore === null ? [assetId] : []));

    if (recorded.length > 0) {
      await tx
        .insert(assetValues)
        .values(recorded)
        .onConflictDoUpdate({
          target: [assetValues.assetId, assetValues.year, assetValues.month],
          set: { valueOre: sql`excluded.value_ore`, updatedAt: sql`now()` },
        });
    }

    if (blanked.length > 0) {
      await tx
        .delete(assetValues)
        .where(
          and(
            inArray(assetValues.assetId, blanked),
            eq(assetValues.year, at.year),
            eq(assetValues.month, at.month),
          ),
        );
    }

    return "saved";
  });
}
