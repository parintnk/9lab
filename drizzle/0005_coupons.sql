ALTER TABLE "coupon" ALTER COLUMN "value" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "coupon" ADD COLUMN "title" text NOT NULL;--> statement-breakpoint
ALTER TABLE "coupon" ADD COLUMN "max_discount" integer;--> statement-breakpoint
ALTER TABLE "coupon" ADD COLUMN "shipping_only" text;--> statement-breakpoint
ALTER TABLE "coupon" ADD COLUMN "gift_variant_id" integer;--> statement-breakpoint
ALTER TABLE "coupon" ADD COLUMN "claimable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_coupon" ADD COLUMN "claimed_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "coupon" ADD CONSTRAINT "coupon_gift_variant_id_variant_id_fk" FOREIGN KEY ("gift_variant_id") REFERENCES "public"."variant"("id") ON DELETE set null ON UPDATE no action;