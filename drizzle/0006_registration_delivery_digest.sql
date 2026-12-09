ALTER TABLE "registration_attempt" ADD COLUMN "code_digest" text;--> statement-breakpoint
ALTER TABLE "registration_attempt" ADD COLUMN "previous_expires_at" timestamp with time zone;