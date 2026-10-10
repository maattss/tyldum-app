import { z } from "zod";
import { GOAL_TYPES } from "./kinds.js";

/**
 * The one description of a training program the AI can produce, and the arithmetic that
 * turns its one-week blueprint into a whole block.
 */

export const MAX_EXERCISES_PER_WORKOUT = 8;
export const MAX_WEEKS = 12;

export const plannedExerciseSchema = z.object({
  exerciseName: z.string().min(1).max(120),
  sets: z.number().int().min(1).max(20).optional(),
  // Free text, so "8-12" and "AMRAP" are both expressible.
  reps: z.string().max(20).optional(),
  weightKg: z.number().min(0).max(500).optional(),
  rpe: z.number().min(1).max(10).optional(),
  restSeconds: z.number().int().min(0).max(900).optional(),
  durationSeconds: z.number().int().min(0).max(36_000).optional(),
  distanceMeters: z.number().int().min(0).max(200_000).optional(),
  notes: z.string().max(500).optional(),
});

export const plannedWorkoutSchema = z.object({
  name: z.string().min(1).max(120),
  /** ISO: 1 = Monday .. 7 = Sunday. */
  dayOfWeek: z.number().int().min(1).max(7),
  // Required, not defaulted: a default makes the field optional in the JSON schema the
  // model sees, and models then leave a workout's exercises out altogether.
  exercises: z.array(plannedExerciseSchema).min(1),
});

export const plannedWeekSchema = z.object({
  weekNumber: z.number().int().min(1).max(52),
  focus: z.string().max(200).optional(),
  isDeload: z.boolean().default(false),
  workouts: z.array(plannedWorkoutSchema).default([]),
});

export const programPlanSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  goalType: z.enum(GOAL_TYPES),
  daysPerWeek: z.number().int().min(1).max(7),
  weeks: z.array(plannedWeekSchema).min(1),
});

/**
 * What the model is asked for: one week of training and the shape of the block.
 * `expandBlueprint` derives the other weeks. Asking for one week rather than the whole
 * program keeps the call well inside a function's time limit.
 */
export const programBlueprintSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  goalType: z.enum(GOAL_TYPES),
  daysPerWeek: z.number().int().min(1).max(7),
  totalWeeks: z.number().int().min(1).max(MAX_WEEKS),
  weekFocus: z.string().max(200).optional(),
  workouts: z.array(plannedWorkoutSchema).min(1),
});

export type PlannedExercise = z.infer<typeof plannedExerciseSchema>;
export type PlannedWorkout = z.infer<typeof plannedWorkoutSchema>;
export type PlannedWeek = z.infer<typeof plannedWeekSchema>;
export type ProgramPlan = z.infer<typeof programPlanSchema>;
export type ProgramBlueprint = z.infer<typeof programBlueprintSchema>;

/** Weekly load increase applied to prescribed weights. */
const WEEKLY_PROGRESSION = 0.025;
/** Plates come in 2.5 kg steps, so progressed weights snap to them. */
const WEIGHT_STEP_KG = 2.5;

/**
 * Turns a one-week blueprint into a full program.
 *
 * Progression is plain arithmetic rather than another model call: fast, free, testable,
 * and unlike a prompt asking the model to "progress sensibly", it always progresses.
 * A block of four weeks or more finishes with a lighter week.
 */
export function expandBlueprint(blueprint: ProgramBlueprint): ProgramPlan {
  const totalWeeks = clamp(blueprint.totalWeeks, 1, MAX_WEEKS);
  const deloadWeek = totalWeeks >= 4 ? totalWeeks : null;
  const weeks: PlannedWeek[] = [];

  for (let weekNumber = 1; weekNumber <= totalWeeks; weekNumber++) {
    const isDeload = weekNumber === deloadWeek;

    weeks.push({
      weekNumber,
      focus: isDeload ? "Deload" : blueprint.weekFocus,
      isDeload,
      workouts: blueprint.workouts.map((workout) => ({
        ...workout,
        exercises: workout.exercises.map((exercise) =>
          progressExercise(exercise, weekNumber - 1, isDeload),
        ),
      })),
    });
  }

  return normalizePlan(
    {
      name: blueprint.name,
      description: blueprint.description,
      goalType: blueprint.goalType,
      daysPerWeek: blueprint.daysPerWeek,
      weeks,
    },
    { maxWeeks: totalWeeks, daysPerWeek: blueprint.daysPerWeek },
  );
}

function progressExercise(
  exercise: PlannedExercise,
  weekIndex: number,
  isDeload: boolean,
): PlannedExercise {
  if (isDeload) {
    return {
      ...exercise,
      // Cut volume before intensity: the weight stays and the sets drop.
      sets: exercise.sets ? Math.max(1, Math.round(exercise.sets * 0.6)) : undefined,
      rpe: exercise.rpe ? clampRpe(exercise.rpe - 2) : undefined,
      durationSeconds: scaleInt(exercise.durationSeconds, 0.7),
      distanceMeters: scaleInt(exercise.distanceMeters, 0.7),
    };
  }

  if (weekIndex === 0) {
    return exercise;
  }

  const factor = 1 + WEEKLY_PROGRESSION * weekIndex;

  return {
    ...exercise,
    weightKg: exercise.weightKg
      ? roundToStep(exercise.weightKg * factor, WEIGHT_STEP_KG)
      : undefined,
    // With no prescribed weight, effort is the only lever.
    rpe:
      exercise.rpe && !exercise.weightKg ? clampRpe(exercise.rpe + 0.5 * weekIndex) : exercise.rpe,
    durationSeconds: scaleInt(exercise.durationSeconds, factor),
    distanceMeters: scaleInt(exercise.distanceMeters, factor),
  };
}

/**
 * Makes a model-produced plan safe to store: weeks renumbered 1..n (so the unique week
 * number holds), one workout per day, at most `daysPerWeek` workouts and
 * MAX_EXERCISES_PER_WORKOUT exercises, and every exercise with something to do.
 */
export function normalizePlan(
  plan: ProgramPlan,
  options: { maxWeeks?: number; daysPerWeek?: number } = {},
): ProgramPlan {
  const maxWeeks = Math.min(options.maxWeeks ?? MAX_WEEKS, MAX_WEEKS);
  const daysPerWeek = options.daysPerWeek ?? plan.daysPerWeek;
  const weeks = plan.weeks
    .slice(0, maxWeeks)
    .map((week, index) => normalizeWeek(week, index + 1, daysPerWeek));

  return {
    name: plan.name.trim() || "Training program",
    description: plan.description?.trim() || undefined,
    goalType: plan.goalType,
    daysPerWeek: clamp(daysPerWeek, 1, 7),
    weeks: weeks.length > 0 ? weeks : [{ weekNumber: 1, isDeload: false, workouts: [] }],
  };
}

/** The workouts of one week made safe to store, as `normalizePlan` describes. */
export function normalizeWorkouts(workouts: PlannedWorkout[], daysPerWeek = 7): PlannedWorkout[] {
  const seenDays = new Set<number>();
  const result: PlannedWorkout[] = [];

  for (const workout of [...workouts].sort((a, b) => a.dayOfWeek - b.dayOfWeek)) {
    if (result.length >= clamp(daysPerWeek, 1, 7)) {
      break;
    }

    const dayOfWeek = clamp(workout.dayOfWeek, 1, 7);

    if (seenDays.has(dayOfWeek)) {
      continue;
    }

    seenDays.add(dayOfWeek);
    result.push({
      name: workout.name.trim() || `Workout ${result.length + 1}`,
      dayOfWeek,
      exercises: workout.exercises
        .map(normalizeExercise)
        .filter((exercise) => exercise !== null)
        .slice(0, MAX_EXERCISES_PER_WORKOUT),
    });
  }

  return result;
}

function normalizeWeek(week: PlannedWeek, weekNumber: number, daysPerWeek: number): PlannedWeek {
  return {
    weekNumber,
    focus: week.focus?.trim() || undefined,
    isDeload: week.isDeload,
    workouts: normalizeWorkouts(week.workouts, daysPerWeek),
  };
}

function normalizeExercise(exercise: PlannedExercise): PlannedExercise | null {
  const name = exercise.exerciseName.trim();

  if (!name) {
    return null;
  }

  const normalized: PlannedExercise = {
    exerciseName: name,
    sets: exercise.sets,
    reps: exercise.reps?.trim() || undefined,
    weightKg: exercise.weightKg,
    rpe: exercise.rpe,
    restSeconds: exercise.restSeconds,
    durationSeconds: exercise.durationSeconds,
    distanceMeters: exercise.distanceMeters,
    notes: exercise.notes?.trim() || undefined,
  };

  // Something to do: sets, a duration or a distance. Otherwise three sets.
  const hasPrescription =
    normalized.sets !== undefined ||
    normalized.durationSeconds !== undefined ||
    normalized.distanceMeters !== undefined;

  return hasPrescription ? normalized : { ...normalized, sets: 3 };
}

function scaleInt(value: number | undefined, factor: number): number | undefined {
  return value === undefined ? undefined : Math.max(1, Math.round(value * factor));
}

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function clampRpe(value: number): number {
  return Math.min(10, Math.max(1, Math.round(value * 2) / 2));
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(max, Math.max(min, Math.round(value)));
}
