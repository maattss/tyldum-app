-- The training module goes from weekday programs to rotations. Programs in the old shape
-- cannot be carried over (production had none), so they and their conversations go.
DELETE FROM "training_chat_messages";--> statement-breakpoint
DELETE FROM "training_programs";--> statement-breakpoint
ALTER TABLE "training_check_ins" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "training_logged_sets" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "training_weeks" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "training_workout_exercises" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "training_workouts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "training_check_ins" CASCADE;--> statement-breakpoint
DROP TABLE "training_logged_sets" CASCADE;--> statement-breakpoint
DROP TABLE "training_weeks" CASCADE;--> statement-breakpoint
DROP TABLE "training_workout_exercises" CASCADE;--> statement-breakpoint
DROP TABLE "training_workouts" CASCADE;--> statement-breakpoint
ALTER TABLE "training_programs" DROP CONSTRAINT "training_programs_days_per_week";--> statement-breakpoint
ALTER TABLE "training_programs" DROP CONSTRAINT "training_programs_total_weeks";--> statement-breakpoint
ALTER TABLE "training_programs" DROP COLUMN "target_date";--> statement-breakpoint
ALTER TABLE "training_programs" DROP COLUMN "days_per_week";--> statement-breakpoint
ALTER TABLE "training_programs" DROP COLUMN "total_weeks";--> statement-breakpoint
ALTER TABLE "training_programs" DROP COLUMN "start_date";--> statement-breakpoint
DROP TYPE "public"."training_workout_status";