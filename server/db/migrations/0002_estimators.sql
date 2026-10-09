CREATE TYPE "public"."estimator_kind" AS ENUM('house_index', 'depreciation');--> statement-breakpoint
CREATE TABLE "asset_estimators" (
	"asset_id" integer PRIMARY KEY NOT NULL,
	"kind" "estimator_kind" NOT NULL,
	"ssb_region" text,
	"ssb_housing_type" text,
	"annual_rate_bp" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_estimators_settings" CHECK (("asset_estimators"."kind" = 'house_index' and "asset_estimators"."ssb_region" is not null and "asset_estimators"."ssb_housing_type" is not null and "asset_estimators"."annual_rate_bp" is null)
        or ("asset_estimators"."kind" = 'depreciation' and "asset_estimators"."annual_rate_bp" between 0 and 10000 and "asset_estimators"."ssb_region" is null and "asset_estimators"."ssb_housing_type" is null))
);
--> statement-breakpoint
CREATE TABLE "asset_vehicles" (
	"asset_id" integer PRIMARY KEY NOT NULL,
	"registration" varchar(7) NOT NULL,
	"make" text,
	"model" text,
	"first_registered" date,
	"fuel" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "house_price_indexes" (
	"region" text NOT NULL,
	"housing_type" text NOT NULL,
	"year" smallint NOT NULL,
	"quarter" smallint NOT NULL,
	"value" double precision NOT NULL,
	CONSTRAINT "house_price_indexes_region_housing_type_year_quarter_pk" PRIMARY KEY("region","housing_type","year","quarter")
);
--> statement-breakpoint
ALTER TABLE "asset_estimators" ADD CONSTRAINT "asset_estimators_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_vehicles" ADD CONSTRAINT "asset_vehicles_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;