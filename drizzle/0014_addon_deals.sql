CREATE TABLE "addon_deal" (
	"variant_id" integer PRIMARY KEY NOT NULL,
	"price" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "addon_deal_price" CHECK ("addon_deal"."price" > 0)
);
--> statement-breakpoint
ALTER TABLE "addon_deal" ADD CONSTRAINT "addon_deal_variant_id_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variant"("id") ON DELETE cascade ON UPDATE no action;