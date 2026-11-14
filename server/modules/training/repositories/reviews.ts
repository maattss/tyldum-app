import { and, eq } from "drizzle-orm";
import type { PlannedExercise } from "../../../../src/modules/training/domain/plan.js";
import type { Database } from "../../../db/database.js";
import { coachReviews } from "../schema.js";

export type CoachReview = {
  workoutId: number;
  sessionId: number;
  note: string;
  exercises: PlannedExercise[] | null;
};

/** The coach's look at the latest workout, or null when there is none waiting. */
export async function getReview(db: Database, userId: string): Promise<CoachReview | null> {
  const [row] = await db
    .select({
      workoutId: coachReviews.workoutId,
      sessionId: coachReviews.sessionId,
      note: coachReviews.note,
      exercises: coachReviews.exercises,
    })
    .from(coachReviews)
    .where(eq(coachReviews.userId, userId));

  return row ?? null;
}

/** Keep a review in place of any earlier one: only the latest workout's counts. */
export async function saveReview(db: Database, userId: string, review: CoachReview): Promise<void> {
  await db
    .insert(coachReviews)
    .values({ userId, ...review })
    .onConflictDoUpdate({
      target: coachReviews.userId,
      set: { ...review, createdAt: new Date() },
    });
}

/** Drop the waiting review; with a session, only if it is for that session. */
export async function clearReview(db: Database, userId: string, sessionId?: number) {
  await db
    .delete(coachReviews)
    .where(
      and(
        eq(coachReviews.userId, userId),
        sessionId === undefined ? undefined : eq(coachReviews.sessionId, sessionId),
      ),
    );
}
