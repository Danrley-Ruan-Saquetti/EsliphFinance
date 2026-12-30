CREATE TABLE "recurrence_saved_dates" (
	"recurrence_id" uuid NOT NULL,
	"date" date NOT NULL,
	CONSTRAINT "recurrence_saved_dates_recurrence_id_date_pk" PRIMARY KEY("recurrence_id","date")
);
--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "origin_id" uuid;--> statement-breakpoint
ALTER TABLE "recurrences" ADD COLUMN "effective_from" date;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "occurrence_date" date;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "is_exception" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "recurrence_saved_dates" ADD CONSTRAINT "recurrence_saved_dates_recurrence_id_recurrences_id_fk" FOREIGN KEY ("recurrence_id") REFERENCES "public"."recurrences"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recurrences_origin_id_index" ON "recurrences" USING btree ("origin_id");