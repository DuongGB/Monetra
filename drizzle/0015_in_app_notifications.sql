CREATE TABLE "in_app_notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text DEFAULT 'daily-summary' NOT NULL,
	"day" text NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "in_app_notifications" ADD CONSTRAINT "in_app_notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "in_app_notifications" ADD CONSTRAINT "in_app_notifications_snapshot_id_notification_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."notification_snapshots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "in_app_notification_owner_kind_day" ON "in_app_notifications" USING btree ("user_id","kind","day");--> statement-breakpoint
CREATE INDEX "in_app_notification_owner_created" ON "in_app_notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "in_app_notification_created_at" ON "in_app_notifications" USING btree ("created_at");--> statement-breakpoint
INSERT INTO "in_app_notifications" ("user_id", "kind", "day", "snapshot_id", "created_at")
SELECT s."user_id", 'daily-summary', s."day", s."id", COALESCE(o."scheduled_at", s."cutoff")
FROM "notification_snapshots" s
LEFT JOIN "notification_occurrences" o ON o."user_id" = s."user_id" AND o."day" = s."day"
WHERE s."version" = 2 AND s."cutoff" >= now() - interval '30 days'
ON CONFLICT ("user_id", "kind", "day") DO NOTHING;
