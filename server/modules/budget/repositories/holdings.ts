import { asc, desc, eq, inArray } from "drizzle-orm";
import type { HoldingsInput } from "../../../../src/modules/budget/contract.js";
import type { Database } from "../../../db/database.js";
import { assetHoldings } from "../schema.js";
import { ownedAssetType, type SaveResult } from "./estimators.js";

export type Holding = HoldingsInput["holdings"][number] & { valuedOn: string };

/** The holdings of each of these assets, largest first; assets with none are left out. */
export async function holdingsFor(
  db: Database,
  assetIds: number[],
): Promise<Map<number, Holding[]>> {
  const byAsset = new Map<number, Holding[]>();

  if (assetIds.length === 0) {
    return byAsset;
  }

  const rows = await db
    .select({
      assetId: assetHoldings.assetId,
      name: assetHoldings.name,
      units: assetHoldings.units,
      costBasisOre: assetHoldings.costBasisOre,
      valueOre: assetHoldings.valueOre,
      valuedOn: assetHoldings.valuedOn,
    })
    .from(assetHoldings)
    .where(inArray(assetHoldings.assetId, assetIds))
    .orderBy(desc(assetHoldings.valueOre), asc(assetHoldings.id));

  for (const { assetId, ...holding } of rows) {
    byAsset.set(assetId, [...(byAsset.get(assetId) ?? []), holding]);
  }

  return byAsset;
}

/**
 * Replace everything one of the user's stock or fund accounts holds. Only a "stock" asset
 * holds anything; a home with shares in it would be a mistake, so it is refused.
 */
export async function saveHoldings(
  db: Database,
  userId: string,
  assetId: number,
  { valuedOn, holdings }: HoldingsInput,
): Promise<SaveResult> {
  const type = await ownedAssetType(db, userId, assetId);

  if (type === null) {
    return "not_found";
  }

  if (type !== "stock") {
    return "wrong_type";
  }

  await db.transaction(async (tx) => {
    await tx.delete(assetHoldings).where(eq(assetHoldings.assetId, assetId));

    if (holdings.length > 0) {
      await tx
        .insert(assetHoldings)
        .values(holdings.map((holding) => ({ assetId, valuedOn, ...holding })));
    }
  });

  return "saved";
}
