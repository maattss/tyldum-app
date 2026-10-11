ALTER TABLE "training_phases" ADD COLUMN "deload" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- The winter program's Christmas week, already loaded in production, is a deload.
UPDATE "training_phases" SET "deload" = true WHERE "name" = 'Lett uke (jul)';
