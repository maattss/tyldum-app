import { z } from "zod";
import { MODALITIES } from "./domain/kinds.js";
import { plannedWorkoutSchema } from "./domain/plan.js";

/**
 * The request bodies the training API accepts, shared by the SPA's forms and the server.
 *
 * Weights are kilograms and RPE is 1-10, exactly as the user typed them.
 */

/** The language the AI should answer in: the one the app is showing. */
const locale = z.enum(["en", "no"]);

export const createProgramInput = z.object({
  description: z.string().trim().min(1, "Describe what you want to train for.").max(4000),
  daysPerWeek: z.number().int().min(1).max(7).optional(),
  totalWeeks: z.number().int().min(1).max(12).optional(),
  locale,
});

export const updateProgramInput = z
  .object({
    name: z.string().trim().min(1, "Give it a name.").max(120),
    description: z.string().trim().max(500).nullable(),
    status: z.enum(["active", "completed", "archived"]),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, "Nothing to update.");

const setValues = {
  reps: z.number().int().min(0).max(1000).nullable(),
  weightKg: z.number().min(0).max(500).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  durationSeconds: z.number().int().min(0).max(36_000).nullable(),
  distanceMeters: z.number().int().min(0).max(200_000).nullable(),
  notes: z.string().trim().max(500).nullable(),
};

export const updateSetInput = z.object(setValues).partial();

/**
 * One set. Without a set number it becomes the next set; with one it replaces that set,
 * which is what re-tapping "log" on a set should do.
 */
export const logSetInput = updateSetInput.extend({
  workoutExerciseId: z.number().int().positive(),
  setNumber: z.number().int().min(1).max(50).optional(),
});

export const completeWorkoutInput = z.object({
  status: z.enum(["completed", "skipped", "planned"]).default("completed"),
  perceivedExertion: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const exerciseInput = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(120),
  modality: z.enum(MODALITIES).default("strength"),
  description: z.string().trim().max(1000).optional(),
  muscleGroups: z.array(z.string().trim().min(1)).max(20).default([]),
  equipment: z.array(z.string().trim().min(1)).max(20).default([]),
});

export const checkInInput = z.object({
  /** Defaults to the active program's current week. */
  weekId: z.number().int().positive().optional(),
  fatigueLevel: z.number().int().min(1).max(10),
  sleepQuality: z.number().int().min(1).max(10).nullable().optional(),
  availableDays: z.number().int().min(0).max(7).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const coachMessageInput = z.object({
  message: z.string().trim().min(1).max(2000),
  locale,
});

/** Accept a coach proposal: the week as it should look afterwards. */
export const applyProposalInput = z.object({
  weekId: z.number().int().positive(),
  workouts: z.array(plannedWorkoutSchema).max(7),
});

export const onboardingMessageInput = z.object({
  message: z.string().trim().min(1).max(4000),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1) }))
    .max(40)
    .default([]),
  /** Ask for a program preview now rather than another question. */
  forcePreview: z.boolean().default(false),
  locale,
});

export type CreateProgramInput = z.infer<typeof createProgramInput>;
export type LogSetInput = z.infer<typeof logSetInput>;
export type UpdateSetInput = z.infer<typeof updateSetInput>;
export type CompleteWorkoutInput = z.infer<typeof completeWorkoutInput>;
export type ExerciseInput = z.infer<typeof exerciseInput>;
export type CheckInInput = z.infer<typeof checkInInput>;
