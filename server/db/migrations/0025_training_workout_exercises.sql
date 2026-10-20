CREATE TABLE "training_workout_exercises" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "training_workout_exercises_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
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
	"notes" text,
	"workout_id" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "training_workout_exercises" ADD CONSTRAINT "training_workout_exercises_exercise_id_training_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."training_exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_workout_exercises" ADD CONSTRAINT "training_workout_exercises_workout_id_training_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."training_workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "training_workout_exercises_workout_id" ON "training_workout_exercises" USING btree ("workout_id","position");