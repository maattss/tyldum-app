CREATE TYPE "public"."golf_fault" AS ENUM('slice', 'hook', 'fat', 'thin', 'shank', 'three_putt');--> statement-breakpoint
CREATE TABLE "golf_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"handicap" double precision,
	"main_fault" "golf_fault",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "golf_profiles_handicap" CHECK ("golf_profiles"."handicap" is null or "golf_profiles"."handicap" between -10 and 54)
);
