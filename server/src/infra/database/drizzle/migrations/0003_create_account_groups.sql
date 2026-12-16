CREATE TYPE "public"."account_group_type" AS ENUM('default', 'credit_card');--> statement-breakpoint
CREATE TABLE "account_groups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" "account_group_type" NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account_groups" ADD CONSTRAINT "account_groups_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "account_groups_owner_id_lower_name_unique" ON "account_groups" USING btree ("owner_id",lower("name"));