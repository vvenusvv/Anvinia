-- Anvinia: stores the Apple Watch exercise minutes (運動分鐘) sent by the Health Shortcut.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Run it BEFORE the new version goes live (the app reads this column).

ALTER TABLE "health_daily" ADD COLUMN IF NOT EXISTS "exercise_min" integer;
