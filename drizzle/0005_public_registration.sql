CREATE TABLE "registration_attempt" (
	"email_key" text PRIMARY KEY NOT NULL,
	"delivery_id" text,
	"expires_at" timestamp with time zone,
	"sends" integer DEFAULT 0 NOT NULL,
	"guesses" integer DEFAULT 0 NOT NULL,
	"pending_id" text,
	"reserved_at" timestamp with time zone,
	"retry_at" timestamp with time zone,
	"retain_until" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "registration_attempt_retain_until_idx" ON "registration_attempt" USING btree ("retain_until");