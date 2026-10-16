CREATE TABLE "rental_events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rental_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"unit_id" integer NOT NULL,
	"year" smallint NOT NULL,
	"month" smallint NOT NULL,
	"kind" text NOT NULL,
	"amount_ore" bigint DEFAULT 0 NOT NULL,
	"note" varchar(255) DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rental_events_month_range" CHECK ("rental_events"."month" between 1 and 12),
	CONSTRAINT "rental_events_kind" CHECK (("rental_events"."kind" = 'vacancy' and "rental_events"."amount_ore" = 0) or ("rental_events"."kind" = 'cost' and "rental_events"."amount_ore" > 0))
);
--> statement-breakpoint
CREATE TABLE "rental_units" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rental_units_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"name" varchar(255) NOT NULL,
	"property_asset_id" integer,
	"mortgage_asset_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "budget_items" ADD COLUMN "rental_unit_id" integer;--> statement-breakpoint
ALTER TABLE "rental_events" ADD CONSTRAINT "rental_events_unit_id_rental_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."rental_units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rental_units" ADD CONSTRAINT "rental_units_property_asset_id_assets_id_fk" FOREIGN KEY ("property_asset_id") REFERENCES "public"."assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rental_units" ADD CONSTRAINT "rental_units_mortgage_asset_id_assets_id_fk" FOREIGN KEY ("mortgage_asset_id") REFERENCES "public"."assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rental_events_unit_id" ON "rental_events" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "rental_units_user_id" ON "rental_units" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_rental_unit_id_rental_units_id_fk" FOREIGN KEY ("rental_unit_id") REFERENCES "public"."rental_units"("id") ON DELETE set null ON UPDATE no action;