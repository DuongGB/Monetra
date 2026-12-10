CREATE TABLE "notification_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"registration_id" uuid NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"day" text NOT NULL,
	"registration_revision" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempt_id" uuid,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone NOT NULL,
	"submitted_at" timestamp with time zone,
	"receipt_id" text,
	"receipt_checked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notification_runs" (
	"day" text PRIMARY KEY NOT NULL,
	"cursor" uuid,
	"complete" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"day" text NOT NULL,
	"cutoff" timestamp with time zone NOT NULL,
	"income" bigint NOT NULL,
	"expense" bigint NOT NULL,
	"previous_income" bigint NOT NULL,
	"previous_expense" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_registration_id_notification_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."notification_registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_snapshot_id_notification_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."notification_snapshots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_snapshots" ADD CONSTRAINT "notification_snapshots_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notification_delivery_registration_day" ON "notification_deliveries" USING btree ("registration_id","day");--> statement-breakpoint
CREATE INDEX "notification_delivery_due" ON "notification_deliveries" USING btree ("day","status","next_attempt_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_snapshot_owner_day" ON "notification_snapshots" USING btree ("user_id","day");