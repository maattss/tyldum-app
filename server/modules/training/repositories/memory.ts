import { eq } from "drizzle-orm";
import type { Database } from "../../../db/database.js";
import { coachMemory } from "../schema.js";

export type CoachMemory = { content: string; updatedAt: Date };

/** What the coach remembers about the user, or null before it has learnt anything. */
export async function getMemory(db: Database, userId: string): Promise<CoachMemory | null> {
  const [row] = await db
    .select({ content: coachMemory.content, updatedAt: coachMemory.updatedAt })
    .from(coachMemory)
    .where(eq(coachMemory.userId, userId));

  return row ?? null;
}

/** Replace what the coach remembers, as the coach rewrites it or the user corrects it. */
export async function saveMemory(
  db: Database,
  userId: string,
  content: string,
): Promise<CoachMemory> {
  const [row] = await db
    .insert(coachMemory)
    .values({ userId, content })
    .onConflictDoUpdate({
      target: coachMemory.userId,
      set: { content, updatedAt: new Date() },
    })
    .returning({ content: coachMemory.content, updatedAt: coachMemory.updatedAt });

  return row!;
}
