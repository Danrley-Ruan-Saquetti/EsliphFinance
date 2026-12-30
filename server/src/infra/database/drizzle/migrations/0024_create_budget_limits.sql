CREATE TYPE "public"."budget_limit_scope" AS ENUM('from_month', 'only_month');--> statement-breakpoint
CREATE TABLE "budget_limits" (
	"budget_id" uuid NOT NULL,
	"month" date NOT NULL,
	"scope" "budget_limit_scope" NOT NULL,
	"amount" bigint NOT NULL,
	CONSTRAINT "budget_limits_budget_id_month_scope_pk" PRIMARY KEY("budget_id","month","scope")
);
--> statement-breakpoint
ALTER TABLE "budget_limits" ADD CONSTRAINT "budget_limits_budget_id_budgets_id_fk" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE no action ON UPDATE no action;