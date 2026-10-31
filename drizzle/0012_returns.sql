ALTER TABLE "order" ADD COLUMN "return_status" text;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "return_reason" text;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "return_note" text;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "return_requested_at" timestamp;