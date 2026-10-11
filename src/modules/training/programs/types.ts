import type { IsoDate } from "../domain/dates.js";
import type { GoalType } from "../domain/kinds.js";

/**
 * A program written as data in the repo and loaded into the database with
 * `npm run training:load`, so it is reviewed like code. Exercises are named as in the
 * library (English); the pages show them in Norwegian.
 */
export type ProgramDefinition = {
  /** Stable id, so loading the same program twice is refused. */
  slug: string;
  name: string;
  description: string;
  goalType: GoalType;
  startsOn: IsoDate;
  endsOn?: IsoDate;
  phases: PhaseDefinition[];
  /** Workouts already done, to start the history and the weight suggestions from. */
  history?: HistoryEntry[];
};

export type PhaseDefinition = {
  name: string;
  startsOn: IsoDate;
  focus?: string;
  /** A lighter stretch: weights eased off the phase before, and never raised. */
  deload?: boolean;
  sessions: SessionDefinition[];
};

export type SessionDefinition = {
  label: string;
  name: string;
  /** Outside the rotation: done when there is time, never "next". */
  optional?: boolean;
  notes?: string;
  exercises: ExerciseDefinition[];
};

export type ExerciseDefinition = {
  exercise: string;
  sets?: number;
  reps?: string;
  /** Where it starts. For pull-ups and chins, the weight added to the body. */
  weightKg?: number;
  rpe?: number;
  restSeconds?: number;
  durationSeconds?: number;
  distanceMeters?: number;
  /** 2.5 kg unless said. */
  incrementKg?: number;
  /** Exercises with the same letter are a superset. */
  superset?: string;
  notes?: string;
};

export type HistoryEntry = {
  session: string;
  on: IsoDate;
  notes?: string;
  exercises: {
    exercise: string;
    sets: { reps?: number; weightKg?: number; durationSeconds?: number }[];
  }[];
};
