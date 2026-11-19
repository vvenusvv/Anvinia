-- Removes Health fields the Shortcut can't send: workouts, sleep and resting heart rate.
-- Run only AFTER the new version is live on Vercel. Safe to run more than once. Deletes that data permanently.

DROP TABLE IF EXISTS "workouts" CASCADE;
ALTER TABLE "health_daily" DROP COLUMN IF EXISTS "sleep_min";
ALTER TABLE "health_daily" DROP COLUMN IF EXISTS "resting_hr";
