import { desc, eq, sql } from "drizzle-orm";
import type { CashFlowInput, MonthlyFinance } from "../../../../src/modules/budget/contract.js";
import type { YearMonth } from "../../../../src/modules/budget/domain/year-month.js";
import type { Database } from "../../../db/database.js";
import { monthlyFinances } from "../schema.js";

const columns = {
  year: monthlyFinances.year,
  month: monthlyFinances.month,
  incomeOre: monthlyFinances.incomeOre,
  spendingOre: monthlyFinances.spendingOre,
};

/**
 * Every month of cash flow the user has entered, newest first.
 *
 * Unbounded on purpose: a personal budget gains twelve rows a year, so the whole history
 * is smaller than the round trips it would take to fetch it piecemeal.
 */
export async function listFinances(db: Database, userId: string): Promise<MonthlyFinance[]> {
  return db
    .select(columns)
    .from(monthlyFinances)
    .where(eq(monthlyFinances.userId, userId))
    .orderBy(desc(monthlyFinances.year), desc(monthlyFinances.month));
}

/**
 * Record a month's income and spending, replacing whatever was there.
 */
export async function saveFinance(
  db: Database,
  userId: string,
  at: YearMonth,
  input: CashFlowInput,
): Promise<MonthlyFinance> {
  const [saved] = await db
    .insert(monthlyFinances)
    .values({ userId, ...at, ...input })
    .onConflictDoUpdate({
      target: [monthlyFinances.userId, monthlyFinances.year, monthlyFinances.month],
      set: { ...input, updatedAt: sql`now()` },
    })
    .returning(columns);

  if (saved === undefined) {
    throw new Error("Upsert returned no row");
  }

  return saved;
}
