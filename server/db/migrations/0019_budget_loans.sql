CREATE TABLE "asset_loans" (
	"asset_id" integer PRIMARY KEY NOT NULL,
	"annual_rate_bp" integer NOT NULL,
	"repayment" text NOT NULL,
	"term_ore" bigint NOT NULL,
	"fee_ore" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_loans_repayment" CHECK ("asset_loans"."repayment" in ('annuity', 'serial')),
	CONSTRAINT "asset_loans_rate" CHECK ("asset_loans"."annual_rate_bp" between 0 and 10000),
	CONSTRAINT "asset_loans_amounts" CHECK ("asset_loans"."term_ore" > 0 and "asset_loans"."fee_ore" >= 0)
);
--> statement-breakpoint
ALTER TABLE "asset_loans" ADD CONSTRAINT "asset_loans_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;