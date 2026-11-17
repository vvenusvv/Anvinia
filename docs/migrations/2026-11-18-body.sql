-- Weight, body fat and BMI on the Health page. Safe to run more than once.
ALTER TABLE "health_daily" ADD COLUMN IF NOT EXISTS "weight_kg" numeric(5, 2);
ALTER TABLE "health_daily" ADD COLUMN IF NOT EXISTS "body_fat_pct" numeric(4, 1);
ALTER TABLE "health_daily" ADD COLUMN IF NOT EXISTS "bmi" numeric(4, 1);
