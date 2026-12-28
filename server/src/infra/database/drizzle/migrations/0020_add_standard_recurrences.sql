CREATE TYPE "public"."recurrence_frequency" AS ENUM('daily', 'weekdays', 'weekends', 'weekly', 'every_two_weeks', 'every_four_weeks', 'monthly', 'end_of_month', 'every_two_months', 'every_three_months', 'every_four_months', 'every_six_months', 'yearly');--> statement-breakpoint
CREATE TABLE "recurrence_tags" (
	"recurrence_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "recurrence_tags_recurrence_id_tag_id_pk" PRIMARY KEY("recurrence_id","tag_id")
);
--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "frequency" "recurrence_frequency";--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "end_date" date;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "account_id" uuid;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "destination_account_id" uuid;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "category_id" uuid;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "debit_card_id" uuid;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "transaction_type" "transaction_type";--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "amount" bigint;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "recurrence_tags" ADD CONSTRAINT "recurrence_tags_recurrence_id_recurrences_id_fk" FOREIGN KEY ("recurrence_id") REFERENCES "public"."recurrences"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrence_tags" ADD CONSTRAINT "recurrence_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recurrence_tags_tag_id_index" ON "recurrence_tags" USING btree ("tag_id");--> statement-breakpoint
ALTER TABLE "recurrences" ADD CONSTRAINT "recurrences_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrences" ADD CONSTRAINT "recurrences_destination_account_id_accounts_id_fk" FOREIGN KEY ("destination_account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrences" ADD CONSTRAINT "recurrences_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrences" ADD CONSTRAINT "recurrences_debit_card_id_debit_cards_id_fk" FOREIGN KEY ("debit_card_id") REFERENCES "public"."debit_cards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recurrences_owner_id_index" ON "recurrences" USING btree ("owner_id");