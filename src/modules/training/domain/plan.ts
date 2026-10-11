import { z } from "zod";

/**
 * One exercise as the coach proposes it for a session: named as in the library, with its
 * targets. Accepting a proposal turns these into the session's exercises.
 */

export const MAX_EXERCISES_PER_SESSION = 10;

export const plannedExerciseSchema = z.object({
  exerciseName: z.string().min(1).max(120),
  sets: z.number().int().min(1).max(20).optional(),
  // Free text, so "6-8" and "AMRAP" are both expressible.
  reps: z.string().max(20).optional(),
  weightKg: z.number().min(0).max(500).optional(),
  rpe: z.number().min(1).max(10).optional(),
  restSeconds: z.number().int().min(0).max(900).optional(),
  durationSeconds: z.number().int().min(0).max(36_000).optional(),
  distanceMeters: z.number().int().min(0).max(200_000).optional(),
  notes: z.string().max(500).optional(),
  /** Kilograms added once every rep is made; 2.5 unless said. */
  incrementKg: z.number().min(0.25).max(10).optional(),
  /** Exercises with the same letter are done as a superset. */
  superset: z.string().max(2).optional(),
});

export type PlannedExercise = z.infer<typeof plannedExerciseSchema>;
