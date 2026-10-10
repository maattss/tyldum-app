CREATE TYPE "public"."training_chat_role" AS ENUM('user', 'assistant');--> statement-breakpoint
CREATE TYPE "public"."training_goal_type" AS ENUM('strength', 'muscle_gain', 'weight_loss', 'endurance', 'general_fitness');--> statement-breakpoint
CREATE TYPE "public"."training_modality" AS ENUM('strength', 'cardio', 'mobility');--> statement-breakpoint
CREATE TYPE "public"."training_program_status" AS ENUM('active', 'completed', 'archived');--> statement-breakpoint
CREATE TYPE "public"."training_workout_status" AS ENUM('planned', 'completed', 'skipped');--> statement-breakpoint
CREATE TABLE "training_chat_messages" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_chat_messages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"program_id" integer,
	"role" "training_chat_role" NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "training_check_ins" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_check_ins_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"week_id" integer NOT NULL,
	"fatigue_level" smallint NOT NULL,
	"sleep_quality" smallint,
	"available_days" smallint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_check_ins_week" UNIQUE("week_id"),
	CONSTRAINT "training_check_ins_fatigue" CHECK ("training_check_ins"."fatigue_level" between 1 and 10),
	CONSTRAINT "training_check_ins_sleep" CHECK ("training_check_ins"."sleep_quality" is null or "training_check_ins"."sleep_quality" between 1 and 10),
	CONSTRAINT "training_check_ins_available_days" CHECK ("training_check_ins"."available_days" is null or "training_check_ins"."available_days" between 0 and 7)
);
--> statement-breakpoint
CREATE TABLE "training_exercises" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_exercises_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text,
	"name" varchar(120) NOT NULL,
	"modality" "training_modality" DEFAULT 'strength' NOT NULL,
	"description" text,
	"muscle_groups" text[] DEFAULT '{}' NOT NULL,
	"equipment" text[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "training_logged_sets" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_logged_sets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"workout_exercise_id" integer NOT NULL,
	"set_number" smallint NOT NULL,
	"reps" smallint,
	"weight_kg" real,
	"rpe" real,
	"duration_seconds" integer,
	"distance_meters" integer,
	"notes" text,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_logged_sets_set_number" UNIQUE("workout_exercise_id","set_number"),
	CONSTRAINT "training_logged_sets_rpe" CHECK ("training_logged_sets"."rpe" is null or "training_logged_sets"."rpe" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "training_programs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_programs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text,
	"goal_type" "training_goal_type" DEFAULT 'general_fitness' NOT NULL,
	"target_date" date,
	"days_per_week" smallint NOT NULL,
	"total_weeks" smallint NOT NULL,
	"start_date" date NOT NULL,
	"status" "training_program_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_programs_days_per_week" CHECK ("training_programs"."days_per_week" between 1 and 7),
	CONSTRAINT "training_programs_total_weeks" CHECK ("training_programs"."total_weeks" between 1 and 52)
);
--> statement-breakpoint
CREATE TABLE "training_weeks" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_weeks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"program_id" integer NOT NULL,
	"week_number" smallint NOT NULL,
	"focus" text,
	"is_deload" boolean DEFAULT false NOT NULL,
	CONSTRAINT "training_weeks_program_week" UNIQUE("program_id","week_number")
);
--> statement-breakpoint
CREATE TABLE "training_workout_exercises" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_workout_exercises_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"workout_id" integer NOT NULL,
	"exercise_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"target_sets" smallint,
	"target_reps" varchar(20),
	"target_weight_kg" real,
	"target_rpe" real,
	"rest_seconds" integer,
	"target_duration_seconds" integer,
	"target_distance_meters" integer,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "training_workouts" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_workouts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"week_id" integer NOT NULL,
	"name" varchar(120) NOT NULL,
	"day_of_week" smallint NOT NULL,
	"status" "training_workout_status" DEFAULT 'planned' NOT NULL,
	"completed_at" timestamp with time zone,
	"perceived_exertion" smallint,
	"notes" text,
	CONSTRAINT "training_workouts_week_day" UNIQUE("week_id","day_of_week"),
	CONSTRAINT "training_workouts_day_of_week" CHECK ("training_workouts"."day_of_week" between 1 and 7),
	CONSTRAINT "training_workouts_perceived_exertion" CHECK ("training_workouts"."perceived_exertion" is null or "training_workouts"."perceived_exertion" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "training_chat_messages" ADD CONSTRAINT "training_chat_messages_program_id_training_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."training_programs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_check_ins" ADD CONSTRAINT "training_check_ins_week_id_training_weeks_id_fk" FOREIGN KEY ("week_id") REFERENCES "public"."training_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_logged_sets" ADD CONSTRAINT "training_logged_sets_workout_exercise_id_training_workout_exercises_id_fk" FOREIGN KEY ("workout_exercise_id") REFERENCES "public"."training_workout_exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_weeks" ADD CONSTRAINT "training_weeks_program_id_training_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."training_programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_workout_exercises" ADD CONSTRAINT "training_workout_exercises_workout_id_training_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."training_workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_workout_exercises" ADD CONSTRAINT "training_workout_exercises_exercise_id_training_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."training_exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_workouts" ADD CONSTRAINT "training_workouts_week_id_training_weeks_id_fk" FOREIGN KEY ("week_id") REFERENCES "public"."training_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "training_chat_messages_user_id" ON "training_chat_messages" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "training_check_ins_user_id" ON "training_check_ins" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "training_exercises_owner_name" ON "training_exercises" USING btree (coalesce("user_id", ''),lower("name"));--> statement-breakpoint
CREATE INDEX "training_programs_user_id" ON "training_programs" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "training_workout_exercises_workout_id" ON "training_workout_exercises" USING btree ("workout_id","position");