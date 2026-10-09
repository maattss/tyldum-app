import { parseArgs } from "node:util";
import { currentYearMonth } from "../src/lib/domain/year-month.js";
import { getDatabase } from "../server/db/client.js";
import { createAsset, listPortfolio, saveMonthValues } from "../server/repositories/assets.js";
import { listFinances, saveFinance } from "../server/repositories/finances.js";
import { demoData } from "./demo-data.ts";

/**
 * Fill one user's account with 18 months of demo data:
 *
 *   npm run db:seed -- --user user_2abc...
 *
 * The user id is the Clerk id (Clerk dashboard → Users). Refuses to touch a user who already
 * has any data, so it can never mix invented numbers into real ones, whichever database
 * DATABASE_URL points at.
 */
const { values } = parseArgs({ options: { user: { type: "string" } } });
const userId = values.user;

if (!userId) {
  console.error("Usage: npm run db:seed -- --user <clerk user id>");
  process.exit(1);
}

const db = getDatabase();

if ((await listPortfolio(db, userId)).length > 0 || (await listFinances(db, userId)).length > 0) {
  console.error(`User ${userId} already has data; not seeding over it.`);
  process.exit(1);
}

const data = demoData(currentYearMonth());

for (const [index, at] of data.months.entries()) {
  const cashFlow = data.cashFlow[index];

  if (cashFlow) {
    await saveFinance(db, userId, at, cashFlow);
  }
}

for (const { values: history, ...input } of data.assets) {
  const asset = await createAsset(db, userId, input);

  for (const [index, at] of data.months.entries()) {
    const ore = history[index];

    if (ore !== null && ore !== undefined) {
      await saveMonthValues(db, userId, at, [{ assetId: asset.id, ore }]);
    }
  }
}

console.log(
  `Seeded ${data.assets.length} assets and ${data.cashFlow.filter(Boolean).length} months for ${userId}.`,
);
process.exit(0);
