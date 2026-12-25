CREATE TABLE "notification_occurrences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"day" text NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"cursor" uuid,
	"complete" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
DROP INDEX "notification_snapshot_owner_day";--> statement-breakpoint
DROP INDEX "notification_delivery_due";--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD COLUMN "scheduled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
UPDATE notification_deliveries d SET scheduled_at = s.cutoff, expires_at = s.cutoff + interval '1 hour',
  status = CASE WHEN d.status IN ('pending', 'retryable') THEN 'failed' WHEN d.status = 'submitting' THEN 'unknown' ELSE d.status END
FROM notification_snapshots s WHERE s.id = d.snapshot_id;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ALTER COLUMN "scheduled_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ALTER COLUMN "expires_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_settings" ADD COLUMN "notification_time" text DEFAULT '00:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_settings" ADD COLUMN "next_notification_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notification_snapshots" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_snapshots" ALTER COLUMN "version" SET DEFAULT 2;--> statement-breakpoint
ALTER TABLE "notification_occurrences" ADD CONSTRAINT "notification_occurrences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notification_occurrence_owner_day" ON "notification_occurrences" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "notification_occurrence_due" ON "notification_occurrences" USING btree ("complete","scheduled_at");--> statement-breakpoint
CREATE INDEX "notification_settings_due" ON "notification_settings" USING btree ("next_notification_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_snapshot_owner_day_version" ON "notification_snapshots" USING btree ("user_id","day","version");--> statement-breakpoint
CREATE INDEX "notification_delivery_due" ON "notification_deliveries" USING btree ("status","next_attempt_at","expires_at");
--> statement-breakpoint
INSERT INTO notification_settings (user_id)
SELECT DISTINCT user_id FROM notification_registrations WHERE active ON CONFLICT (user_id) DO NOTHING;
--> statement-breakpoint
UPDATE notification_settings s SET next_notification_at =
  ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'
WHERE EXISTS (SELECT 1 FROM notification_registrations r WHERE r.user_id = s.user_id AND r.active);
