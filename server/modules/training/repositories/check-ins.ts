import { and, desc, eq } from "drizzle-orm";
import type { CheckInInput } from "../../../../src/modules/training/contract.js";
import type { IsoDate } from "../../../../src/modules/training/domain/dates.js";
import type { Database } from "../../../db/database.js";
import { checkIns } from "../schema.js";

export type CheckIn = typeof checkIns.$inferSelect;

/** The user's check-ins, newest first. */
export async function recentCheckIns(db: Database, userId: string, limit = 10): Promise<CheckIn[]> {
  return db
    .select()
    .from(checkIns)
    .where(eq(checkIns.userId, userId))
    .orderBy(desc(checkIns.weekStart))
    .limit(limit);
}

export async function checkInForWeek(
  db: Database,
  userId: string,
  weekStart: IsoDate,
): Promise<CheckIn | null> {
  const [checkIn] = await db
    .select()
    .from(checkIns)
    .where(and(eq(checkIns.userId, userId), eq(checkIns.weekStart, weekStart)));

  return checkIn ?? null;
}

/** Record how a week went; checking in again the same week updates it. */
export async function saveCheckIn(
  db: Database,
  userId: string,
  weekStart: IsoDate,
  input: CheckInInput,
): Promise<CheckIn> {
  const values = {
    fatigueLevel: input.fatigueLevel,
    sleepQuality: input.sleepQuality ?? null,
    availableDays: input.availableDays ?? null,
    notes: input.notes ?? null,
  };
  const [saved] = await db
    .insert(checkIns)
    .values({ userId, weekStart, ...values })
    .onConflictDoUpdate({ target: [checkIns.userId, checkIns.weekStart], set: values })
    .returning();

  return saved!;
}
