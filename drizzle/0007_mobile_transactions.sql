CREATE TABLE "mobile_transaction_creates" (
	"user_id" text NOT NULL,
	"key" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"transaction_id" uuid NOT NULL,
	CONSTRAINT "mobile_transaction_creates_user_id_key_pk" PRIMARY KEY("user_id","key")
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "mobile_transaction_creates" ADD CONSTRAINT "mobile_transaction_creates_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;