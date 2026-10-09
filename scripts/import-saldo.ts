import { Pool } from "@neondatabase/serverless";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import { parseArgs } from "node:util";
import { authUsers } from "../server/db/auth-schema.js";
import { getDatabase } from "../server/db/client.js";
import * as schema from "../server/db/schema.js";
import {
  assetEstimators,
  assets,
  assetValues,
  assetVehicles,
  housePriceIndexes,
  monthlyFinances,
} from "../server/db/schema.js";

/**
 * Copy one account's budget from Saldo's database into this one, once:
 *
 *   SALDO_DATABASE_URL=… npm run import:saldo -- --email you@example.com          # dry run
 *   SALDO_DATABASE_URL=… npm run import:saldo -- --email you@example.com --apply  # copy
 *
 * Saldo is only read. The account must already exist here (npm run user:create) and have
 * no budget data yet, so running it twice cannot duplicate anything. Asset ids are new
 * here, so values, estimators and vehicles are re-pointed at the copied assets. SSB's
 * house price index is copied whole, so estimates work before the first cron run.
 */
const { values } = parseArgs({
  options: {
    email: { type: "string" },
    "saldo-email": { type: "string" },
    apply: { type: "boolean", default: false },
  },
});

const email = values.email;
const saldoEmail = values["saldo-email"] ?? email;
const saldoUrl = process.env.SALDO_DATABASE_URL;

if (!email || !saldoUrl) {
  console.error(
    "Usage: SALDO_DATABASE_URL=… npm run import:saldo -- --email you@example.com " +
      "[--saldo-email other@example.com] [--apply]",
  );
  process.exit(1);
}

const source = drizzle({ client: new Pool({ connectionString: saldoUrl }), schema });
const target = getDatabase();

const [saldoUser] = await source
  .select({ id: authUsers.id })
  .from(authUsers)
  .where(eq(authUsers.email, saldoEmail!));
const [user] = await target
  .select({ id: authUsers.id })
  .from(authUsers)
  .where(eq(authUsers.email, email));

if (!saldoUser) {
  console.error(`No account ${saldoEmail} in Saldo's database.`);
  process.exit(1);
}

if (!user) {
  console.error(`No account ${email} here; create it first with npm run user:create.`);
  process.exit(1);
}

const existing = await target
  .select({ id: assets.id })
  .from(assets)
  .where(eq(assets.userId, user.id))
  .limit(1);
const existingFinances = await target
  .select({ id: monthlyFinances.id })
  .from(monthlyFinances)
  .where(eq(monthlyFinances.userId, user.id))
  .limit(1);

if (existing.length > 0 || existingFinances.length > 0) {
  console.error(`${email} already has budget data here. Nothing was copied.`);
  process.exit(1);
}

const finances = await source
  .select()
  .from(monthlyFinances)
  .where(eq(monthlyFinances.userId, saldoUser.id));
const sourceAssets = await source.select().from(assets).where(eq(assets.userId, saldoUser.id));
const assetIds = sourceAssets.map((asset) => asset.id);
const [values_, estimators, vehicles] =
  assetIds.length === 0
    ? [[], [], []]
    : await Promise.all([
        source.select().from(assetValues).where(inArray(assetValues.assetId, assetIds)),
        source.select().from(assetEstimators).where(inArray(assetEstimators.assetId, assetIds)),
        source.select().from(assetVehicles).where(inArray(assetVehicles.assetId, assetIds)),
      ]);
const indexes = await source.select().from(housePriceIndexes);

console.log(
  `From Saldo (${saldoEmail}): ${finances.length} months of cash flow, ${sourceAssets.length} ` +
    `assets, ${values_.length} values, ${estimators.length} estimators, ${vehicles.length} ` +
    `vehicles, ${indexes.length} house price index rows.`,
);

if (!values.apply) {
  console.log("Dry run: nothing was written. Add --apply to copy.");
  process.exit(0);
}

await target.transaction(async (tx) => {
  if (finances.length > 0) {
    await tx
      .insert(monthlyFinances)
      .values(finances.map(({ id: _id, ...row }) => ({ ...row, userId: user.id })));
  }

  // New ids here: remember which copied asset each of Saldo's became.
  const idMap = new Map<number, number>();

  for (const { id, ...row } of sourceAssets) {
    const [copied] = await tx
      .insert(assets)
      .values({ ...row, userId: user.id })
      .returning({ id: assets.id });
    idMap.set(id, copied!.id);
  }

  const newId = (assetId: number) => idMap.get(assetId)!;

  if (values_.length > 0) {
    await tx
      .insert(assetValues)
      .values(values_.map(({ id: _id, ...row }) => ({ ...row, assetId: newId(row.assetId) })));
  }

  if (estimators.length > 0) {
    await tx
      .insert(assetEstimators)
      .values(estimators.map((row) => ({ ...row, assetId: newId(row.assetId) })));
  }

  if (vehicles.length > 0) {
    await tx
      .insert(assetVehicles)
      .values(vehicles.map((row) => ({ ...row, assetId: newId(row.assetId) })));
  }

  if (indexes.length > 0) {
    await tx.insert(housePriceIndexes).values(indexes).onConflictDoNothing();
  }
});

console.log(`Copied into ${email}.`);
process.exit(0);
