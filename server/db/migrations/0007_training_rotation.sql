CREATE TYPE "public"."training_workout_state" AS ENUM('in_progress', 'completed', 'skipped');--> statement-breakpoint
CREATE TABLE "training_check_ins" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_check_ins_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"week_start" date NOT NULL,
	"fatigue_level" smallint NOT NULL,
	"sleep_quality" smallint,
	"available_days" smallint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_check_ins_user_week" UNIQUE("user_id","week_start"),
	CONSTRAINT "training_check_ins_fatigue" CHECK ("training_check_ins"."fatigue_level" between 1 and 10),
	CONSTRAINT "training_check_ins_sleep" CHECK ("training_check_ins"."sleep_quality" is null or "training_check_ins"."sleep_quality" between 1 and 10),
	CONSTRAINT "training_check_ins_available_days" CHECK ("training_check_ins"."available_days" is null or "training_check_ins"."available_days" between 0 and 7)
);
--> statement-breakpoint
CREATE TABLE "training_logged_sets" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_logged_sets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"workout_id" integer NOT NULL,
	"exercise_id" integer NOT NULL,
	"set_number" smallint NOT NULL,
	"reps" smallint,
	"weight_kg" real,
	"rpe" real,
	"duration_seconds" integer,
	"distance_meters" integer,
	"notes" text,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_logged_sets_set" UNIQUE("workout_id","exercise_id","set_number"),
	CONSTRAINT "training_logged_sets_rpe" CHECK ("training_logged_sets"."rpe" is null or "training_logged_sets"."rpe" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "training_phases" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_phases_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"program_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"name" varchar(120) NOT NULL,
	"starts_on" date NOT NULL,
	"focus" text,
	CONSTRAINT "training_phases_program_position" UNIQUE("program_id","position")
);
--> statement-breakpoint
CREATE TABLE "training_session_exercises" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_session_exercises_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"session_id" integer NOT NULL,
	"exercise_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"target_sets" smallint,
	"target_reps" varchar(20),
	"target_weight_kg" real,
	"target_rpe" real,
	"rest_seconds" integer,
	"target_duration_seconds" integer,
	"target_distance_meters" integer,
	"increment_kg" real DEFAULT 2.5 NOT NULL,
	"superset" varchar(4),
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "training_sessions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_sessions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"phase_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"label" varchar(8) NOT NULL,
	"name" varchar(120) NOT NULL,
	"optional" boolean DEFAULT false NOT NULL,
	"notes" text,
	CONSTRAINT "training_sessions_phase_position" UNIQUE("phase_id","position")
);
--> statement-breakpoint
CREATE TABLE "training_workouts" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_workouts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"program_id" integer,
	"session_id" integer,
	"label" varchar(8) NOT NULL,
	"name" varchar(120) NOT NULL,
	"performed_on" date NOT NULL,
	"state" "training_workout_state" DEFAULT 'in_progress' NOT NULL,
	"completed_at" timestamp with time zone,
	"perceived_exertion" smallint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_workouts_perceived_exertion" CHECK ("training_workouts"."perceived_exertion" is null or "training_workouts"."perceived_exertion" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "training_programs" ADD COLUMN "slug" varchar(60);--> statement-breakpoint
ALTER TABLE "training_programs" ADD COLUMN "starts_on" date NOT NULL;--> statement-breakpoint
ALTER TABLE "training_programs" ADD COLUMN "ends_on" date;--> statement-breakpoint
ALTER TABLE "training_logged_sets" ADD CONSTRAINT "training_logged_sets_workout_id_training_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."training_workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_logged_sets" ADD CONSTRAINT "training_logged_sets_exercise_id_training_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."training_exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_phases" ADD CONSTRAINT "training_phases_program_id_training_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."training_programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_session_exercises" ADD CONSTRAINT "training_session_exercises_session_id_training_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."training_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_session_exercises" ADD CONSTRAINT "training_session_exercises_exercise_id_training_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."training_exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_phase_id_training_phases_id_fk" FOREIGN KEY ("phase_id") REFERENCES "public"."training_phases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_workouts" ADD CONSTRAINT "training_workouts_program_id_training_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."training_programs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_workouts" ADD CONSTRAINT "training_workouts_session_id_training_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."training_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "training_logged_sets_exercise_id" ON "training_logged_sets" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "training_session_exercises_session_id" ON "training_session_exercises" USING btree ("session_id","position");--> statement-breakpoint
CREATE INDEX "training_workouts_user_id" ON "training_workouts" USING btree ("user_id","performed_on");--> statement-breakpoint
ALTER TABLE "training_programs" ADD CONSTRAINT "training_programs_user_slug" UNIQUE("user_id","slug");