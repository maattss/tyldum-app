import { z } from "zod";
import { MODALITIES } from "./domain/kinds.js";
import { MAX_EXERCISES_PER_SESSION, plannedExerciseSchema } from "./domain/plan.js";

/**
 * The request bodies the training API accepts, shared by the SPA's forms and the server.
 *
 * Weights are kilograms and RPE is 1-10, exactly as the user typed them.
 */

/** The language the AI should answer in: the one the app is showing. */
const locale = z.enum(["en", "no"]);

export const updateProgramInput = z
  .object({
    name: z.string().trim().min(1, "Give it a name.").max(120),
    description: z.string().trim().max(500).nullable(),
    status: z.enum(["active", "archived"]),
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
  exerciseId: z.number().int().positive(),
  /** Required: a set without one would take max + 1, and two at once overwrite each other. */
  setNumber: z.number().int().min(1).max(50),
});

/** Start a session of the current program: today unless another date is given. */
export const startWorkoutInput = z.object({
  sessionId: z.number().int().positive(),
  performedOn: z.iso.date().optional(),
});

/** Finish a workout as done or skipped, or open it again. */
export const finishWorkoutInput = z.object({
  state: z.enum(["completed", "skipped", "in_progress"]).default("completed"),
  perceivedExertion: z.number().int().min(1).max(10).nullable().optional(),
  /** How the session went, 1 (badly) to 6 (great). */
  rating: z.number().int().min(1).max(6).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  /** The language the coach's memory of this workout is written in. */
  locale: locale.optional(),
});

/** How long the coach's memory may grow; it is rewritten to stay under this. */
export const MAX_MEMORY_LENGTH = 4000;

/** The user's own correction of what the coach remembers. */
export const memoryInput = z.object({
  content: z.string().trim().max(MAX_MEMORY_LENGTH),
});

export const exerciseInput = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(120),
  modality: z.enum(MODALITIES).default("strength"),
  description: z.string().trim().max(1000).optional(),
  muscleGroups: z.array(z.string().trim().min(1)).max(20).default([]),
  equipment: z.array(z.string().trim().min(1)).max(20).default([]),
});

export const coachMessageInput = z.object({
  message: z.string().trim().min(1).max(2000),
  locale,
  /** The workout the user is asking from, mid-session; the coach then sees it. */
  workoutId: z.number().int().positive().optional(),
  /** The session about to be started, asked about before it; the coach then sees it. */
  sessionId: z.number().int().positive().optional(),
});

/**
 * Accept a coach proposal: the session's exercises as they should be afterwards. "today"
 * changes only the open workout (`workoutId`); "program" changes the session, and the
 * open workout follows it.
 */
export const applyProposalInput = z
  .object({
    sessionId: z.number().int().positive(),
    exercises: z.array(plannedExerciseSchema).min(1).max(MAX_EXERCISES_PER_SESSION),
    scope: z.enum(["today", "program"]).default("program"),
    workoutId: z.number().int().positive().optional(),
  })
  .refine((input) => input.scope === "program" || input.workoutId !== undefined, {
    message: "A change for today needs the workout.",
    path: ["workoutId"],
  });

export type LogSetInput = z.infer<typeof logSetInput>;
export type UpdateSetInput = z.infer<typeof updateSetInput>;
export type FinishWorkoutInput = z.infer<typeof finishWorkoutInput>;
export type ExerciseInput = z.infer<typeof exerciseInput>;
