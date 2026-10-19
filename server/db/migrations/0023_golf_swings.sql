CREATE TYPE "public"."golf_camera_angle" AS ENUM('down_the_line', 'face_on');--> statement-breakpoint
CREATE TABLE "golf_swings" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "golf_swings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"recorded_on" date NOT NULL,
	"club" varchar(60),
	"camera_angle" "golf_camera_angle" NOT NULL,
	"phases" jsonb NOT NULL,
	"measurements" jsonb NOT NULL,
	"keyframes" jsonb NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"video_key" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "golf_swings_user_id" ON "golf_swings" USING btree ("user_id","recorded_on");