-- Anvinia: removes weigh-ins the old Health Shortcut copied onto days you didn't weigh yourself
-- (it sent the latest scale reading every night). A reading that matches the previous weigh-in exactly is cleared.
-- Run AFTER the new version is live and the nightly Shortcut is fixed, then run the catch-up Shortcut (it restores every real weigh-in).
-- Paste into Supabase → SQL Editor → New query → Run. Run it only BEFORE the catch-up: afterwards it would also
-- clear a real weigh-in that exactly matches the one before it.

UPDATE "health_daily" h SET "weight_kg" = NULL, "body_fat_pct" = NULL, "bmi" = NULL
FROM (
  SELECT "date", "weight_kg", "body_fat_pct", "bmi",
    LAG("weight_kg") OVER w AS pw, LAG("body_fat_pct") OVER w AS pf, LAG("bmi") OVER w AS pb
  FROM "health_daily" WHERE "weight_kg" IS NOT NULL WINDOW w AS (ORDER BY "date")
) p
WHERE h."date" = p."date" AND p."weight_kg" = p.pw
  AND p."body_fat_pct" IS NOT DISTINCT FROM p.pf AND p."bmi" IS NOT DISTINCT FROM p.pb;
