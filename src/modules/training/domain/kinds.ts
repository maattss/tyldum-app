import type { Localized } from "../../../lib/i18n/locale.js";

/**
 * The fixed vocabularies of the training module, shared by the database enums, the API's
 * validation and the pages' labels, so the three cannot drift apart.
 */

export const GOAL_TYPES = [
  "strength",
  "muscle_gain",
  "weight_loss",
  "endurance",
  "general_fitness",
] as const;

export type GoalType = (typeof GOAL_TYPES)[number];

export const GOAL_LABELS: Record<GoalType, Localized> = {
  strength: { en: "Strength", no: "Styrke" },
  muscle_gain: { en: "Muscle gain", no: "Muskelvekst" },
  weight_loss: { en: "Weight loss", no: "Vektnedgang" },
  endurance: { en: "Endurance", no: "Utholdenhet" },
  general_fitness: { en: "General fitness", no: "Generell form" },
};

export const PROGRAM_STATUSES = ["active", "completed", "archived"] as const;

export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

/** A workout is started at the gym, then completed, or skipped. */
export const WORKOUT_STATES = ["in_progress", "completed", "skipped"] as const;

export type WorkoutState = (typeof WORKOUT_STATES)[number];

export const WORKOUT_STATE_LABELS: Record<WorkoutState, Localized> = {
  in_progress: { en: "In progress", no: "Pågår" },
  completed: { en: "Done", no: "Fullført" },
  skipped: { en: "Skipped", no: "Hoppet over" },
};

export const MODALITIES = ["strength", "cardio", "mobility"] as const;

export type Modality = (typeof MODALITIES)[number];

export const MODALITY_LABELS: Record<Modality, Localized> = {
  strength: { en: "Strength", no: "Styrke" },
  cardio: { en: "Cardio", no: "Kondisjon" },
  mobility: { en: "Mobility", no: "Mobilitet" },
};

export const CHAT_ROLES = ["user", "assistant"] as const;

export type ChatRole = (typeof CHAT_ROLES)[number];

/** ISO days, 1 = Monday .. 7 = Sunday, as a workout's `dayOfWeek` counts them. */
export const DAY_NAMES: Localized<readonly string[]> = {
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  no: ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"],
};
