import { desc, eq } from "drizzle-orm";
import type { CheckInInput } from "../../../../src/modules/training/contract.js";
import type { Database } from "../../../db/database.js";
import { checkIns, weeks } from "../schema.js";

export type CheckIn = typeof checkIns.$inferSelect;

/** The user's check-ins, newest first, with the week number each was for. */
export async function recentCheckIns(db: Database, userId: string, limit = 10) {
  const rows = await db
    .select({ checkIn: checkIns, weekNumber: weeks.weekNumber, programId: weeks.programId })
    .from(checkIns)
    .innerJoin(weeks, eq(checkIns.weekId, weeks.id))
    .where(eq(checkIns.userId, userId))
    .orderBy(desc(checkIns.createdAt))
    .limit(limit);

  return rows.map(({ checkIn, weekNumber, programId }) => ({ ...checkIn, weekNumber, programId }));
}

/**
 * Record how a week went. One check-in per week: checking in again updates it. The caller
 * has checked that the week is the user's.
 */
export async function saveCheckIn(
  db: Database,
  userId: string,
  weekId: number,
  input: Omit<CheckInInput, "weekId">,
): Promise<CheckIn> {
  const values = {
    fatigueLevel: input.fatigueLevel,
    sleepQuality: input.sleepQuality ?? null,
    availableDays: input.availableDays ?? null,
    notes: input.notes ?? null,
  };
  const [saved] = await db
    .insert(checkIns)
    .values({ userId, weekId, ...values })
    .onConflictDoUpdate({ target: checkIns.weekId, set: values })
    .returning();

  return saved!;
}
