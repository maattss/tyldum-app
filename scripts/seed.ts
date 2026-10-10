import { eq } from "drizzle-orm";
import { parseArgs } from "node:util";
import { currentYearMonth } from "../src/modules/budget/domain/year-month.js";
import { authUsers } from "../server/db/auth-schema.js";
import { getDatabase } from "../server/db/client.js";
import {
  createAsset,
  listPortfolio,
  saveMonthValues,
} from "../server/modules/budget/repositories/assets.js";
import { listFinances, saveFinance } from "../server/modules/budget/repositories/finances.js";
import { demoData } from "./demo-data.ts";

/**
 * Fill one user's account with 18 months of demo data:
 *
 *   npm run db:seed -- --email you@example.com
 *
 * Refuses to touch an account that already
 * has any data, so it can never mix invented numbers into real ones, whichever database
 * database it is pointed at.
 */
const { values } = parseArgs({ options: { email: { type: "string" } } });

if (!values.email) {
  console.error("Usage: npm run db:seed -- --email <account email>");
  process.exit(1);
}

const db = getDatabase();
const [user] = await db
  .select({ id: authUsers.id })
  .from(authUsers)
  .where(eq(authUsers.email, values.email.toLowerCase()));

if (user === undefined) {
  console.error(`No account with the email ${values.email}; create it with npm run user:create.`);
  process.exit(1);
}

const userId = user.id;

if ((await listPortfolio(db, userId)).length > 0 || (await listFinances(db, userId)).length > 0) {
  console.error(`${values.email} already has data; not seeding over it.`);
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
  `Seeded ${data.assets.length} assets and ${data.cashFlow.filter(Boolean).length} months for ${values.email}.`,
);
process.exit(0);
