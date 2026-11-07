import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import {
  CHAT_ROLES,
  GOAL_TYPES,
  MODALITIES,
  PROGRAM_STATUSES,
  WORKOUT_STATES,
} from "../../../src/modules/training/domain/kinds.js";
import type { PlannedExercise } from "../../../src/modules/training/domain/plan.js";
import { owner } from "../../db/columns.js";
import { authUsers } from "../../db/auth-schema.js";

/**
 * The training module's tables, prefixed `training_` so they stay apart from other
 * modules' in the one database.
 *
 * A program is a rotation, not a calendar: it has phases, a phase has sessions (A, B, and
 * optional ones like C), and a session has exercises with targets. A workout is one
 * session done on a date, with the sets logged in it. `user_id` is the Better Auth user
 * id; programs and workouts carry it, and every query filters on it.
 */

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

export const goalTypeEnum = pgEnum("training_goal_type", GOAL_TYPES);
export const programStatusEnum = pgEnum("training_program_status", PROGRAM_STATUSES);
export const workoutStateEnum = pgEnum("training_workout_state", WORKOUT_STATES);
export const modalityEnum = pgEnum("training_modality", MODALITIES);
export const chatRoleEnum = pgEnum("training_chat_role", CHAT_ROLES);

/**
 * The exercise library: the built-in set (no owner, inserted by migrations) plus the
 * user's own.
 */
export const exercises = pgTable(
  "training_exercises",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    /** Null for the built-in library. */
    userId: text("user_id").references(() => authUsers.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    modality: modalityEnum("modality").notNull().default("strength"),
    description: text("description"),
    muscleGroups: text("muscle_groups").array().notNull().default([]),
    equipment: text("equipment").array().notNull().default([]),
    createdAt,
  },
  (table) => [
    // One exercise per name for each owner (the library counts as one), ignoring case, so
    // "bench press" finds "Bench Press" rather than adding a twin.
    uniqueIndex("training_exercises_owner_name").on(
      sql`coalesce(${table.userId}, '')`,
      sql`lower(${table.name})`,
    ),
  ],
);

/** Raw bytes; drizzle has no bytea of its own. */
const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
});

/**
 * Our own copies of the ExerciseDB animations the library uses
 * (src/modules/training/domain/exercise-guide.ts), by ExerciseDB's id, so the app does not
 * depend on ExerciseDB once one is copied. Shared by every account, as the library is.
 */
export const exerciseAnimations = pgTable("training_exercise_animations", {
  sourceId: varchar("source_id", { length: 40 }).primaryKey(),
  gif: bytea("gif").notNull(),
  createdAt,
});

/**
 * A block of training: the season program, the winter program. The current one is the
 * latest that has started and is not archived, so the winter program takes over on its
 * start date by itself.
 */
export const programs = pgTable(
  "training_programs",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: owner(),
    /** The definition it was loaded from (src/modules/training/programs), if any. */
    slug: varchar("slug", { length: 60 }),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    goalType: goalTypeEnum("goal_type").notNull().default("general_fitness"),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }),
    status: programStatusEnum("status").notNull().default("active"),
    createdAt,
    updatedAt,
  },
  (table) => [
    index("training_programs_user_id").on(table.userId, table.status),
    unique("training_programs_user_slug").on(table.userId, table.slug),
  ],
);

/** A stretch of a program with its own sessions: volume, heavy strength, transition. */
export const phases = pgTable(
  "training_phases",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    programId: integer("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    /** What the phase is for, shown with it. */
    focus: text("focus"),
    /** A lighter stretch: weights eased off the phase before, and never raised. */
    deload: boolean("deload").notNull().default(false),
  },
  (table) => [unique("training_phases_program_position").on(table.programId, table.position)],
);

/** One session of a phase's rotation: "A: Bein + trekk". Optional ones sit outside it. */
export const sessions = pgTable(
  "training_sessions",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    phaseId: integer("phase_id")
      .notNull()
      .references(() => phases.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    label: varchar("label", { length: 8 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    optional: boolean("optional").notNull().default(false),
    notes: text("notes"),
  },
  (table) => [unique("training_sessions_phase_position").on(table.phaseId, table.position)],
);

/** One exercise and its targets, as a session plans it or a workout changes it for the day. */
const prescription = () => ({
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  exerciseId: integer("exercise_id")
    .notNull()
    .references(() => exercises.id),
  position: smallint("position").notNull(),
  targetSets: smallint("target_sets"),
  /** Free text, so "6-8" and "AMRAP" are both expressible. */
  targetReps: varchar("target_reps", { length: 20 }),
  /** Where the exercise starts; after that, the progression rule suggests the weight. */
  targetWeightKg: real("target_weight_kg"),
  targetRpe: real("target_rpe"),
  restSeconds: integer("rest_seconds"),
  targetDurationSeconds: integer("target_duration_seconds"),
  targetDistanceMeters: integer("target_distance_meters"),
  /** What to add once every set makes every rep. */
  incrementKg: real("increment_kg").notNull().default(2.5),
  /** Exercises sharing a letter are done as a superset. */
  superset: varchar("superset", { length: 4 }),
  notes: text("notes"),
});

/** What to do in a session: one exercise and its targets. */
export const sessionExercises = pgTable(
  "training_session_exercises",
  {
    ...prescription(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
  },
  (table) => [index("training_session_exercises_session_id").on(table.sessionId, table.position)],
);

/**
 * One session done on a date. Keeps the session's label and name, so the history still
 * reads right after the program changes or is deleted from under it.
 */
export const workouts = pgTable(
  "training_workouts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: owner(),
    programId: integer("program_id").references(() => programs.id, { onDelete: "set null" }),
    sessionId: integer("session_id").references(() => sessions.id, { onDelete: "set null" }),
    label: varchar("label", { length: 8 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    performedOn: date("performed_on", { mode: "string" }).notNull(),
    state: workoutStateEnum("state").notNull().default("in_progress"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** How hard the session felt as a whole, 1-10. */
    perceivedExertion: smallint("perceived_exertion"),
    /** How the session went, 1 (badly) to 6 (great), as asked on finishing. */
    rating: smallint("rating"),
    notes: text("notes"),
    createdAt,
  },
  (table) => [
    index("training_workouts_user_id").on(table.userId, table.performedOn),
    // At most one workout in progress: a double tap on a slow start makes one, not two.
    uniqueIndex("training_workouts_one_in_progress")
      .on(table.userId)
      .where(sql`${table.state} = 'in_progress'`),
    check(
      "training_workouts_perceived_exertion",
      sql`${table.perceivedExertion} is null or ${table.perceivedExertion} between 1 and 10`,
    ),
    check(
      "training_workouts_rating",
      sql`${table.rating} is null or ${table.rating} between 1 and 6`,
    ),
  ],
);

/** What actually happened, one row per set of an exercise in a workout. */
export const loggedSets = pgTable(
  "training_logged_sets",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id),
    setNumber: smallint("set_number").notNull(),
    reps: smallint("reps"),
    weightKg: real("weight_kg"),
    rpe: real("rpe"),
    durationSeconds: integer("duration_seconds"),
    distanceMeters: integer("distance_meters"),
    notes: text("notes"),
    loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("training_logged_sets_set").on(table.workoutId, table.exerciseId, table.setNumber),
    index("training_logged_sets_exercise_id").on(table.exerciseId),
    check("training_logged_sets_rpe", sql`${table.rpe} is null or ${table.rpe} between 1 and 10`),
  ],
);

/**
 * A workout's own plan, when it was changed for the day only (the coach, mid-session:
 * "swap the bench, the shoulder is sore"). While a workout has rows here, they are its
 * exercises instead of its session's; the session, and so the program, is left alone.
 */
export const workoutExercises = pgTable(
  "training_workout_exercises",
  {
    ...prescription(),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
  },
  (table) => [index("training_workout_exercises_workout_id").on(table.workoutId, table.position)],
);

/** The conversation with the coach, about whichever program was current at the time. */
export const chatMessages = pgTable(
  "training_chat_messages",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: owner(),
    programId: integer("program_id").references(() => programs.id, { onDelete: "set null" }),
    role: chatRoleEnum("role").notNull(),
    content: text("content").notNull(),
    createdAt,
  },
  (table) => [index("training_chat_messages_user_id").on(table.userId, table.createdAt)],
);

/**
 * What the coach remembers about the user's training, beyond the last few workouts and
 * messages: how the lifts are going, what hurts or was swapped and why, preferences and
 * goals. Plain text the coach rewrites after each workout and conversation, and the user
 * can read and correct. One per user; clearing the conversation leaves it.
 */
export const coachMemory = pgTable("training_coach_memory", {
  userId: owner().primaryKey(),
  content: text("content").notNull(),
  updatedAt,
});

/**
 * The coach's look at the latest workout, made after it is finished: a note on how it
 * went and, when the logs call for it, the next session as the coach would have it. Shown
 * on the next session until it is used, put aside, or the next workout is finished. One
 * per user.
 */
export const coachReviews = pgTable("training_coach_reviews", {
  userId: owner().primaryKey(),
  workoutId: integer("workout_id")
    .notNull()
    .references(() => workouts.id, { onDelete: "cascade" }),
  /** The session the review is for: the next one in the rotation after the workout. */
  sessionId: integer("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  note: text("note").notNull(),
  /** The whole session as the coach would have it; null when it should go as planned. */
  exercises: jsonb("exercises").$type<PlannedExercise[]>(),
  createdAt,
});
