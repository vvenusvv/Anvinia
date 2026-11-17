ALTER TABLE "health_daily" ADD COLUMN "weight_kg" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "health_daily" ADD COLUMN "body_fat_pct" numeric(4, 1);--> statement-breakpoint
ALTER TABLE "health_daily" ADD COLUMN "bmi" numeric(4, 1);