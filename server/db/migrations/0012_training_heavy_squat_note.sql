-- The heavy squat's note in the winter program, already loaded: start from the last phase's
-- weight (what the logger suggests), not the October 3 × 6, and none in the light week.
UPDATE "training_session_exercises" SET "notes" = 'Start på vekten fra siste økt i forrige fase.' WHERE "notes" = 'Start på vekten du tok 3 × 6 med i oktober.';--> statement-breakpoint
UPDATE "training_session_exercises" SET "notes" = 'Lett: ca. 85 % av sist.' WHERE "notes" = 'Start på vekten du tok 3 × 6 med i oktober. Lett: ca. 85 % av sist.';
