CREATE TABLE "asset_trades" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "asset_trades_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"asset_id" integer NOT NULL,
	"instrument_id" integer NOT NULL,
	"date" date NOT NULL,
	"side" text NOT NULL,
	"units" double precision NOT NULL,
	"amount_ore" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_trades_side" CHECK ("asset_trades"."side" in ('buy', 'sell')),
	CONSTRAINT "asset_trades_positive" CHECK ("asset_trades"."units" > 0 and "asset_trades"."amount_ore" >= 0)
);
--> statement-breakpoint
CREATE TABLE "currency_rates" (
	"currency" varchar(3) NOT NULL,
	"date" date NOT NULL,
	"nok" double precision NOT NULL,
	CONSTRAINT "currency_rates_currency_date_pk" PRIMARY KEY("currency","date")
);
--> statement-breakpoint
CREATE TABLE "instrument_prices" (
	"instrument_id" integer NOT NULL,
	"date" date NOT NULL,
	"close" double precision NOT NULL,
	CONSTRAINT "instrument_prices_instrument_id_date_pk" PRIMARY KEY("instrument_id","date")
);
--> statement-breakpoint
CREATE TABLE "instruments" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "instruments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"symbol" varchar(32) NOT NULL,
	"name" text NOT NULL,
	"currency" varchar(3) NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instruments_symbol_unique" UNIQUE("symbol")
);
--> statement-breakpoint
ALTER TABLE "asset_trades" ADD CONSTRAINT "asset_trades_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_trades" ADD CONSTRAINT "asset_trades_instrument_id_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "public"."instruments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instrument_prices" ADD CONSTRAINT "instrument_prices_instrument_id_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "public"."instruments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asset_trades_asset_id" ON "asset_trades" USING btree ("asset_id");