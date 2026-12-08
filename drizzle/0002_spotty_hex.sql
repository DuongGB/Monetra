CREATE TYPE "public"."accent_color" AS ENUM('emerald', 'blue', 'violet', 'amber', 'rose');--> statement-breakpoint
CREATE TYPE "public"."default_transaction_type" AS ENUM('expense', 'income');--> statement-breakpoint
CREATE TYPE "public"."theme_preference" AS ENUM('light', 'dark', 'system');--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"theme" "theme_preference" DEFAULT 'system' NOT NULL,
	"accent_color" "accent_color" DEFAULT 'emerald' NOT NULL,
	"hide_balances_by_default" boolean DEFAULT false NOT NULL,
	"default_wallet_id" uuid,
	"default_transaction_type" "default_transaction_type" DEFAULT 'expense' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_default_wallet_id_wallets_id_fk" FOREIGN KEY ("default_wallet_id") REFERENCES "public"."wallets"("id") ON DELETE set null ON UPDATE no action;