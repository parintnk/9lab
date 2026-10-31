ALTER TABLE "order" ADD COLUMN "invoice_title" text;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "payment_method" text;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "paid_at" timestamp;