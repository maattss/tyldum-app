import { asc, eq, isNull, or, sql } from "drizzle-orm";
import type { ExerciseInput } from "../../../../src/modules/training/contract.js";
import type { Database } from "../../../db/database.js";
import { exercises } from "../schema.js";

const columns = {
  id: exercises.id,
  name: exercises.name,
  modality: exercises.modality,
  description: exercises.description,
  muscleGroups: exercises.muscleGroups,
  equipment: exercises.equipment,
  /** Whether the user added it, rather than it being part of the built-in library. */
  custom: sql<boolean>`${exercises.userId} is not null`,
};

/** The built-in library and the user's own exercises, by name. */
export async function listExercises(db: Database, userId: string) {
  return db
    .select(columns)
    .from(exercises)
    .where(or(isNull(exercises.userId), eq(exercises.userId, userId)))
    .orderBy(asc(sql`lower(${exercises.name})`));
}

/** The names the AI may choose from. */
export async function exerciseLibraryNames(db: Database, userId: string): Promise<string[]> {
  return (await listExercises(db, userId)).map((exercise) => exercise.name);
}

/**
 * Add one of the user's own. Null if they already have one by that name, or the built-in
 * library does, ignoring case.
 */
export async function createExercise(db: Database, userId: string, input: ExerciseInput) {
  const existing = (await listExercises(db, userId)).find(
    (exercise) => exercise.name.toLowerCase() === input.name.toLowerCase(),
  );

  if (existing !== undefined) {
    return null;
  }

  const [created] = await db
    .insert(exercises)
    .values({ ...input, userId })
    .returning(columns);

  return created!;
}
