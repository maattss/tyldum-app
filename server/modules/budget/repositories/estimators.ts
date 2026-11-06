import { and, eq, inArray, or, sql } from "drizzle-orm";
import type { z } from "zod";
import type { EstimatorInput, loanInput } from "../../../../src/modules/budget/contract.js";
import type { AssetType } from "../../../../src/modules/budget/domain/asset-type.js";
import type {
  Estimator,
  IndexPoint,
  SsbHousingType,
  SsbRegion,
} from "../../../../src/modules/budget/domain/estimate.js";
import type { LoanTerms } from "../../../../src/modules/budget/domain/loan.js";
import type { Database } from "../../../db/database.js";
import {
  assetEstimators,
  assetLoans,
  assets,
  assetVehicles,
  housePriceIndexes,
} from "../schema.js";
import type { IndexRow } from "../integrations/ssb.js";
import type { Vehicle } from "../integrations/vegvesen.js";
import { ownedRow } from "../../../db/owned.js";

export type SaveResult = "saved" | "not_found" | "wrong_type";

/** Which asset types each kind of estimate makes sense for. */
const ESTIMATOR_TYPES: Record<Estimator["kind"], readonly AssetType[] | "any"> = {
  house_index: ["property"],
  depreciation: "any",
};

/** The type of one of the user's assets, or null if it is not theirs. */
export async function ownedAssetType(
  db: Database,
  userId: string,
  assetId: number,
): Promise<AssetType | null> {
  const [row] = await db
    .select({ type: assets.type })
    .from(assets)
    .where(ownedRow(assets, userId, assetId));

  return row?.type ?? null;
}

/**
 * Turn on (or change) automatic estimates for one of the user's assets.
 *
 * A regional house price index only applies to property: a car that "follows the Oslo
 * housing market" would be a setting nobody meant, so it is refused rather than stored.
 */
export async function setEstimator(
  db: Database,
  userId: string,
  assetId: number,
  estimator: EstimatorInput,
): Promise<SaveResult> {
  const type = await ownedAssetType(db, userId, assetId);

  if (type === null) {
    return "not_found";
  }

  const allowed = ESTIMATOR_TYPES[estimator.kind];

  if (allowed !== "any" && !allowed.includes(type)) {
    return "wrong_type";
  }

  const settings =
    estimator.kind === "house_index"
      ? {
          kind: estimator.kind,
          ssbRegion: estimator.region,
          ssbHousingType: estimator.housingType,
          annualRateBp: null,
        }
      : {
          kind: estimator.kind,
          ssbRegion: null,
          ssbHousingType: null,
          annualRateBp: estimator.annualRateBp,
        };

  await db
    .insert(assetEstimators)
    .values({ assetId, ...settings })
    .onConflictDoUpdate({ target: assetEstimators.assetId, set: settings });

  return "saved";
}

/** Turn estimates off: the asset goes back to carrying its last value forward. */
export async function clearEstimator(db: Database, userId: string, assetId: number) {
  if ((await ownedAssetType(db, userId, assetId)) === null) {
    return false;
  }

  await db.delete(assetEstimators).where(eq(assetEstimators.assetId, assetId));

  return true;
}

/** Only what is borrowed can have loan terms; a credit card's balance is not paid down so. */
const LOAN_TYPES: readonly AssetType[] = ["mortgage", "loan"];

/** Set (or change) the terms of one of the user's loans. */
export async function setLoan(
  db: Database,
  userId: string,
  assetId: number,
  terms: z.output<typeof loanInput>,
): Promise<SaveResult> {
  const type = await ownedAssetType(db, userId, assetId);

  if (type === null) {
    return "not_found";
  }

  if (!LOAN_TYPES.includes(type)) {
    return "wrong_type";
  }

  await db
    .insert(assetLoans)
    .values({ assetId, ...terms })
    .onConflictDoUpdate({ target: assetLoans.assetId, set: terms });

  return "saved";
}

/** Forget a loan's terms: its balance is carried forward again, and it leaves the budget. */
export async function clearLoan(db: Database, userId: string, assetId: number) {
  if ((await ownedAssetType(db, userId, assetId)) === null) {
    return false;
  }

  await db.delete(assetLoans).where(eq(assetLoans.assetId, assetId));

  return true;
}

/** Remember a car's registration and what the vehicle register said about it. */
export async function saveVehicle(
  db: Database,
  userId: string,
  assetId: number,
  vehicle: Vehicle,
): Promise<SaveResult> {
  const type = await ownedAssetType(db, userId, assetId);

  if (type === null) {
    return "not_found";
  }

  if (type !== "car") {
    return "wrong_type";
  }

  await db
    .insert(assetVehicles)
    .values({ assetId, ...vehicle })
    .onConflictDoUpdate({ target: assetVehicles.assetId, set: vehicle });

  return "saved";
}

/** Estimators, vehicles and loan terms for a set of assets, keyed by asset id. */
export async function detailsFor(db: Database, assetIds: number[]) {
  if (assetIds.length === 0) {
    return {
      estimators: new Map<number, Estimator>(),
      vehicles: new Map<number, Vehicle>(),
      loans: new Map<number, LoanTerms>(),
    };
  }

  const [estimatorRows, vehicleRows, loanRows] = await Promise.all([
    db.select().from(assetEstimators).where(inArray(assetEstimators.assetId, assetIds)),
    db.select().from(assetVehicles).where(inArray(assetVehicles.assetId, assetIds)),
    db.select().from(assetLoans).where(inArray(assetLoans.assetId, assetIds)),
  ]);

  return {
    loans: new Map<number, LoanTerms>(
      loanRows.map((row) => [
        row.assetId,
        {
          annualRateBp: row.annualRateBp,
          repayment: row.repayment,
          termOre: row.termOre,
          feeOre: row.feeOre,
        },
      ]),
    ),
    estimators: new Map(estimatorRows.map((row) => [row.assetId, toEstimator(row)])),
    vehicles: new Map(
      vehicleRows.map((row) => [
        row.assetId,
        {
          registration: row.registration,
          make: row.make,
          model: row.model,
          firstRegistered: row.firstRegistered,
          fuel: row.fuel,
        },
      ]),
    ),
  };
}

function toEstimator(row: typeof assetEstimators.$inferSelect): Estimator {
  // The table's check constraint guarantees the fields each kind needs are present.
  return row.kind === "house_index"
    ? {
        kind: "house_index",
        region: row.ssbRegion as SsbRegion,
        housingType: row.ssbHousingType as SsbHousingType,
      }
    : { kind: "depreciation", annualRateBp: row.annualRateBp ?? 0 };
}

/** Store SSB's index, replacing the quarters already held (SSB revises recent ones). */
export async function saveHousePriceIndex(db: Database, rows: IndexRow[]): Promise<void> {
  // Postgres takes at most 65 535 parameters per statement; five per row.
  for (let start = 0; start < rows.length; start += 1_000) {
    await db
      .insert(housePriceIndexes)
      .values(rows.slice(start, start + 1_000))
      .onConflictDoUpdate({
        target: [
          housePriceIndexes.region,
          housePriceIndexes.housingType,
          housePriceIndexes.year,
          housePriceIndexes.quarter,
        ],
        set: { value: sql`excluded.value` },
      });
  }
}

/** The index series the given estimators use, oldest quarter first. */
export async function indexSeriesFor(
  db: Database,
  estimators: Iterable<Estimator>,
): Promise<{ region: SsbRegion; housingType: SsbHousingType; points: IndexPoint[] }[]> {
  const wanted = new Map<string, { region: SsbRegion; housingType: SsbHousingType }>();

  for (const estimator of estimators) {
    if (estimator.kind === "house_index") {
      wanted.set(`${estimator.region}:${estimator.housingType}`, estimator);
    }
  }

  if (wanted.size === 0) {
    return [];
  }

  const rows = await db
    .select()
    .from(housePriceIndexes)
    .where(
      or(
        ...[...wanted.values()].map(({ region, housingType }) =>
          and(eq(housePriceIndexes.region, region), eq(housePriceIndexes.housingType, housingType)),
        ),
      ),
    )
    .orderBy(housePriceIndexes.year, housePriceIndexes.quarter);

  return [...wanted.values()].map(({ region, housingType }) => ({
    region,
    housingType,
    points: rows
      .filter((row) => row.region === region && row.housingType === housingType)
      .map(({ year, quarter, value }) => ({ year, quarter, value })),
  }));
}
