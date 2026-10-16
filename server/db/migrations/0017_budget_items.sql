CREATE TABLE "budget_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "budget_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"name" varchar(255) NOT NULL,
	"kind" text NOT NULL,
	"category" text,
	"amount_ore" bigint NOT NULL,
	"cadence" text NOT NULL,
	"start_year" smallint NOT NULL,
	"start_month" smallint NOT NULL,
	"end_year" smallint,
	"end_month" smallint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budget_items_kind" CHECK ("budget_items"."kind" in ('income', 'cost', 'saving')),
	CONSTRAINT "budget_items_cadence" CHECK ("budget_items"."cadence" in ('monthly', 'quarterly', 'yearly')),
	CONSTRAINT "budget_items_category" CHECK (("budget_items"."kind" = 'cost' and "budget_items"."category" in ('housing', 'food', 'transport', 'insurance', 'subscriptions', 'loans', 'other')) or ("budget_items"."kind" <> 'cost' and "budget_items"."category" is null)),
	CONSTRAINT "budget_items_positive" CHECK ("budget_items"."amount_ore" > 0),
	CONSTRAINT "budget_items_months" CHECK ("budget_items"."start_month" between 1 and 12 and ("budget_items"."end_year" is null) = ("budget_items"."end_month" is null) and ("budget_items"."end_month" is null or "budget_items"."end_month" between 1 and 12)),
	CONSTRAINT "budget_items_end_after_start" CHECK ("budget_items"."end_year" is null or "budget_items"."end_year" * 100 + "budget_items"."end_month" >= "budget_items"."start_year" * 100 + "budget_items"."start_month")
);
--> statement-breakpoint
CREATE INDEX "budget_items_user_id" ON "budget_items" USING btree ("user_id");