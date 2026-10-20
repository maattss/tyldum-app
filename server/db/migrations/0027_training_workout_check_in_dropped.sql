ALTER TABLE "training_workouts" DROP CONSTRAINT "training_workouts_energy";--> statement-breakpoint
ALTER TABLE "training_workouts" DROP CONSTRAINT "training_workouts_sleep";--> statement-breakpoint
ALTER TABLE "training_workouts" DROP COLUMN "energy";--> statement-breakpoint
ALTER TABLE "training_workouts" DROP COLUMN "sleep";--> statement-breakpoint
ALTER TABLE "training_workouts" DROP COLUMN "pain";