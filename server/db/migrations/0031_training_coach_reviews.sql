CREATE TABLE "training_coach_reviews" (
	"user_id" text PRIMARY KEY NOT NULL,
	"workout_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"note" text NOT NULL,
	"exercises" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "training_coach_reviews" ADD CONSTRAINT "training_coach_reviews_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_coach_reviews" ADD CONSTRAINT "training_coach_reviews_workout_id_training_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."training_workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_coach_reviews" ADD CONSTRAINT "training_coach_reviews_session_id_training_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."training_sessions"("id") ON DELETE cascade ON UPDATE no action;