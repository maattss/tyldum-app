CREATE TYPE "public"."asset_type" AS ENUM('bank_account', 'property', 'stock', 'cash', 'car', 'other_asset', 'mortgage', 'loan', 'credit_card');--> statement-breakpoint
CREATE TABLE "asset_values" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "asset_values_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"asset_id" integer NOT NULL,
	"year" smallint NOT NULL,
	"month" smallint NOT NULL,
	"value_ore" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_values_asset_month" UNIQUE("asset_id","year","month"),
	CONSTRAINT "asset_values_month_range" CHECK ("asset_values"."month" between 1 and 12),
	CONSTRAINT "asset_values_non_negative" CHECK ("asset_values"."value_ore" >= 0)
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "assets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"name" varchar(255) NOT NULL,
	"type" "asset_type" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "monthly_finances" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "monthly_finances_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"year" smallint NOT NULL,
	"month" smallint NOT NULL,
	"income_ore" bigint NOT NULL,
	"spending_ore" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monthly_finances_user_month" UNIQUE("user_id","year","month"),
	CONSTRAINT "monthly_finances_month_range" CHECK ("monthly_finances"."month" between 1 and 12),
	CONSTRAINT "monthly_finances_non_negative" CHECK ("monthly_finances"."income_ore" >= 0 and "monthly_finances"."spending_ore" >= 0)
);
--> statement-breakpoint
ALTER TABLE "asset_values" ADD CONSTRAINT "asset_values_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assets_user_id" ON "assets" USING btree ("user_id");