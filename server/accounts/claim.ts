import { inArray, notInArray } from "drizzle-orm";
import { authUsers } from "../db/auth-schema.js";
import type { Database } from "../db/database.js";
import { assets, monthlyFinances } from "../modules/budget/schema.js";

/**
 * The user ids that own data but belong to no account: rows recorded under Clerk, whose
 * ids Better Auth knows nothing about.
 */
export async function orphanedUserIds(db: Database): Promise<string[]> {
  const accountIds = db.select({ id: authUsers.id }).from(authUsers);

  const rows = [
    ...(await db
      .selectDistinct({ userId: assets.userId })
      .from(assets)
      .where(notInArray(assets.userId, accountIds))),
    ...(await db
      .selectDistinct({ userId: monthlyFinances.userId })
      .from(monthlyFinances)
      .where(notInArray(monthlyFinances.userId, accountIds))),
  ];

  return [...new Set(rows.map((row) => row.userId))].sort();
}

/**
 * Give everything owned by the listed ids to one account, in one transaction: either all
 * of it moves or none does.
 */
export async function claimData(db: Database, fromUserIds: string[], toUserId: string) {
  if (fromUserIds.length === 0) {
    return;
  }

  await db.transaction(async (tx) => {
    await tx.update(assets).set({ userId: toUserId }).where(inArray(assets.userId, fromUserIds));
    await tx
      .update(monthlyFinances)
      .set({ userId: toUserId })
      .where(inArray(monthlyFinances.userId, fromUserIds));
  });
}
