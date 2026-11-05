-- Our own copies of the ExerciseDB animations the exercise library uses, filled the first
-- time each is asked for or by `npm run training:animations`.
CREATE TABLE "training_exercise_animations" (
	"source_id" varchar(40) PRIMARY KEY NOT NULL,
	"gif" bytea NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
