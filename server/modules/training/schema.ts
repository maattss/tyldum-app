import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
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
  WORKOUT_STATUSES,
} from "../../../src/modules/training/domain/kinds.js";

/**
 * The training module's tables, prefixed `training_` so they stay apart from other
 * modules' in the one database.
 *
 * `user_id` is the Better Auth user id, as in the budget, and every query filters on it.
 * Rows below a program (weeks, workouts, prescriptions, logged sets) carry no user id of
 * their own: they belong to whoever owns the program, and the repositories reach them only
 * through it.
 */

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

export const goalTypeEnum = pgEnum("training_goal_type", GOAL_TYPES);
export const programStatusEnum = pgEnum("training_program_status", PROGRAM_STATUSES);
export const workoutStatusEnum = pgEnum("training_workout_status", WORKOUT_STATUSES);
export const modalityEnum = pgEnum("training_modality", MODALITIES);
export const chatRoleEnum = pgEnum("training_chat_role", CHAT_ROLES);

/**
 * The exercise library: the built-in set (no owner, inserted by a migration) plus
 * exercises a user adds or the AI names that the library lacks (owned by that user).
 */
export const exercises = pgTable(
  "training_exercises",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    /** Null for the built-in library. */
    userId: text("user_id"),
    name: varchar("name", { length: 120 }).notNull(),
    modality: modalityEnum("modality").notNull().default("strength"),
    description: text("description"),
    muscleGroups: text("muscle_groups").array().notNull().default([]),
    equipment: text("equipment").array().notNull().default([]),
    createdAt,
  },
  (table) => [
    // One exercise per name for each owner (the library counts as one), ignoring case, so
    // "bench press" from the AI finds "Bench Press" rather than adding a twin.
    uniqueIndex("training_exercises_owner_name").on(
      sql`coalesce(${table.userId}, '')`,
      sql`lower(${table.name})`,
    ),
  ],
);

/**
 * A block of training toward one goal. At most one is active per user.
 *
 * Only `start_date` (a Monday) is stored; each week's and workout's date is derived from it
 * and the week and day numbers, so the calendar cannot disagree with itself.
 */
export const programs = pgTable(
  "training_programs",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    goalType: goalTypeEnum("goal_type").notNull().default("general_fitness"),
    targetDate: date("target_date", { mode: "string" }),
    daysPerWeek: smallint("days_per_week").notNull(),
    totalWeeks: smallint("total_weeks").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    status: programStatusEnum("status").notNull().default("active"),
    createdAt,
    updatedAt,
  },
  (table) => [
    index("training_programs_user_id").on(table.userId, table.status),
    check("training_programs_days_per_week", sql`${table.daysPerWeek} between 1 and 7`),
    check("training_programs_total_weeks", sql`${table.totalWeeks} between 1 and 52`),
  ],
);

export const weeks = pgTable(
  "training_weeks",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    programId: integer("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    weekNumber: smallint("week_number").notNull(),
    focus: text("focus"),
    isDeload: boolean("is_deload").notNull().default(false),
  },
  (table) => [unique("training_weeks_program_week").on(table.programId, table.weekNumber)],
);

/** One session. Its ISO day of week (1 = Monday .. 7 = Sunday) also orders the week. */
export const workouts = pgTable(
  "training_workouts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    weekId: integer("week_id")
      .notNull()
      .references(() => weeks.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    dayOfWeek: smallint("day_of_week").notNull(),
    status: workoutStatusEnum("status").notNull().default("planned"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** How hard the session felt as a whole, 1-10. */
    perceivedExertion: smallint("perceived_exertion"),
    notes: text("notes"),
  },
  (table) => [
    unique("training_workouts_week_day").on(table.weekId, table.dayOfWeek),
    check("training_workouts_day_of_week", sql`${table.dayOfWeek} between 1 and 7`),
    check(
      "training_workouts_perceived_exertion",
      sql`${table.perceivedExertion} is null or ${table.perceivedExertion} between 1 and 10`,
    ),
  ],
);

/**
 * What to do in a workout: one exercise and its targets. One shape serves strength and
 * cardio; the fields that do not apply are null.
 */
export const workoutExercises = pgTable(
  "training_workout_exercises",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id),
    position: smallint("position").notNull(),
    targetSets: smallint("target_sets"),
    /** Free text, so "8-12" and "AMRAP" are both expressible. */
    targetReps: varchar("target_reps", { length: 20 }),
    targetWeightKg: real("target_weight_kg"),
    targetRpe: real("target_rpe"),
    restSeconds: integer("rest_seconds"),
    targetDurationSeconds: integer("target_duration_seconds"),
    targetDistanceMeters: integer("target_distance_meters"),
    notes: text("notes"),
  },
  (table) => [index("training_workout_exercises_workout_id").on(table.workoutId, table.position)],
);

/** What actually happened, one row per set. A cardio entry has a duration or distance. */
export const loggedSets = pgTable(
  "training_logged_sets",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    workoutExerciseId: integer("workout_exercise_id")
      .notNull()
      .references(() => workoutExercises.id, { onDelete: "cascade" }),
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
    unique("training_logged_sets_set_number").on(table.workoutExerciseId, table.setNumber),
    check("training_logged_sets_rpe", sql`${table.rpe} is null or ${table.rpe} between 1 and 10`),
  ],
);

/** How a week felt: what the coach reads to adjust what comes next. One per week. */
export const checkIns = pgTable(
  "training_check_ins",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    weekId: integer("week_id")
      .notNull()
      .references(() => weeks.id, { onDelete: "cascade" }),
    /** 1-10, as is sleep quality. */
    fatigueLevel: smallint("fatigue_level").notNull(),
    sleepQuality: smallint("sleep_quality"),
    /** Days the user expects to be able to train next week. */
    availableDays: smallint("available_days"),
    notes: text("notes"),
    createdAt,
    updatedAt,
  },
  (table) => [
    unique("training_check_ins_week").on(table.weekId),
    index("training_check_ins_user_id").on(table.userId, table.createdAt),
    check("training_check_ins_fatigue", sql`${table.fatigueLevel} between 1 and 10`),
    check(
      "training_check_ins_sleep",
      sql`${table.sleepQuality} is null or ${table.sleepQuality} between 1 and 10`,
    ),
    check(
      "training_check_ins_available_days",
      sql`${table.availableDays} is null or ${table.availableDays} between 0 and 7`,
    ),
  ],
);

/** The conversation with the coach, about whichever program was active at the time. */
export const chatMessages = pgTable(
  "training_chat_messages",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull(),
    programId: integer("program_id").references(() => programs.id, { onDelete: "set null" }),
    role: chatRoleEnum("role").notNull(),
    content: text("content").notNull(),
    createdAt,
  },
  (table) => [index("training_chat_messages_user_id").on(table.userId, table.createdAt)],
);
