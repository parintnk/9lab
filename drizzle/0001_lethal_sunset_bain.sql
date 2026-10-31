ALTER TABLE "product" ADD COLUMN "highlights" text;--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "details" text;--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "ingredients" text;--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "images" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "variant" ADD COLUMN "compare_at_price" integer;