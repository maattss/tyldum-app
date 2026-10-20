CREATE TABLE "training_coach_memory" (
	"user_id" text PRIMARY KEY NOT NULL,
	"content" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "training_workouts" ADD COLUMN "energy" smallint;--> statement-breakpoint
ALTER TABLE "training_workouts" ADD COLUMN "sleep" smallint;--> statement-breakpoint
ALTER TABLE "training_workouts" ADD COLUMN "pain" text;--> statement-breakpoint
ALTER TABLE "training_workouts" ADD CONSTRAINT "training_workouts_energy" CHECK ("training_workouts"."energy" is null or "training_workouts"."energy" between 1 and 5);--> statement-breakpoint
ALTER TABLE "training_workouts" ADD CONSTRAINT "training_workouts_sleep" CHECK ("training_workouts"."sleep" is null or "training_workouts"."sleep" between 1 and 5);