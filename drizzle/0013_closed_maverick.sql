CREATE TABLE "session_factor" (
	"session_id" text PRIMARY KEY NOT NULL,
	"factor_id" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "session_factor" ADD CONSTRAINT "session_factor_session_id_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_factor" ADD CONSTRAINT "session_factor_factor_id_two_factor_id_fk" FOREIGN KEY ("factor_id") REFERENCES "public"."two_factor"("id") ON DELETE cascade ON UPDATE no action;