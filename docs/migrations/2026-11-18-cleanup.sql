-- Removes database parts the app no longer uses (statement uploads, fixed-cost flag, Apple Reminders sync).
-- Run only after the new version is live on Vercel. Safe to run more than once. Deletes that data permanently.
DROP TABLE IF EXISTS "statement_imports" CASCADE;
ALTER TABLE "reminders" DROP CONSTRAINT IF EXISTS "reminders_external_id_unique";
ALTER TABLE "categories" DROP COLUMN IF EXISTS "fixed";
ALTER TABLE "reminders" DROP COLUMN IF EXISTS "source";
ALTER TABLE "reminders" DROP COLUMN IF EXISTS "external_id";
ALTER TABLE "transactions" DROP COLUMN IF EXISTS "fixed";
