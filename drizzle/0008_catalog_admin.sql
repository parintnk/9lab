CREATE TABLE "product_section" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "category" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "variant" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "product_section" ADD CONSTRAINT "product_section_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Move the three fixed text columns into rows (the old columns stay until 0009, after the storefront reads the new table).
INSERT INTO "product_section" ("product_id", "title", "body", "sort")
SELECT p."id", s.title, s.body, s.sort
FROM "product" p
CROSS JOIN LATERAL (VALUES (0, 'Highlights', p."highlights"), (1, 'Details', p."details"), (2, 'Ingredients', p."ingredients")) AS s(sort, title, body)
WHERE s.body IS NOT NULL AND btrim(s.body) <> '';
