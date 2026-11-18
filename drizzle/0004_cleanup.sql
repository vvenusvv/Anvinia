ALTER TABLE "statement_imports" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "statement_imports" CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" DROP CONSTRAINT "reminders_external_id_unique";--> statement-breakpoint
ALTER TABLE "categories" DROP COLUMN "fixed";--> statement-breakpoint
ALTER TABLE "reminders" DROP COLUMN "source";--> statement-breakpoint
ALTER TABLE "reminders" DROP COLUMN "external_id";--> statement-breakpoint
ALTER TABLE "transactions" DROP COLUMN "fixed";