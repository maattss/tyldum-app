CREATE TABLE "asset_holdings" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "asset_holdings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"asset_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"units" double precision,
	"cost_basis_ore" bigint NOT NULL,
	"value_ore" bigint NOT NULL,
	"valued_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_holdings_non_negative" CHECK ("asset_holdings"."cost_basis_ore" >= 0 and "asset_holdings"."value_ore" >= 0 and ("asset_holdings"."units" is null or "asset_holdings"."units" > 0))
);
--> statement-breakpoint
ALTER TABLE "asset_holdings" ADD CONSTRAINT "asset_holdings_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asset_holdings_asset_id" ON "asset_holdings" USING btree ("asset_id");