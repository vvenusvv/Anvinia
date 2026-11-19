-- Anvinia: weekly AI & tech-tools trends (collected items, weekly digests, and the day/time/feeds settings).
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Run it BEFORE the new version goes live (the app reads these columns and tables).

CREATE TABLE IF NOT EXISTS "trend_digests" (
	"id" serial PRIMARY KEY NOT NULL,
	"week" text NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"digest" jsonb NOT NULL,
	"markdown" text NOT NULL,
	"sent_at" timestamp with time zone,
	"delivery_error" text,
	CONSTRAINT "trend_digests_week_unique" UNIQUE("week")
);

CREATE TABLE IF NOT EXISTS "trend_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"source" text NOT NULL,
	"snippet" text,
	"published" timestamp with time zone,
	"first_seen" date NOT NULL,
	CONSTRAINT "trend_items_url_unique" UNIQUE("url")
);

ALTER TABLE "settings" ADD COLUMN IF NOT EXISTS "trends_day" integer DEFAULT 0 NOT NULL;
ALTER TABLE "settings" ADD COLUMN IF NOT EXISTS "trends_time" text DEFAULT '09:00' NOT NULL;
ALTER TABLE "settings" ADD COLUMN IF NOT EXISTS "trends_feeds" jsonb DEFAULT '["https://tldr.tech/api/rss/ai","https://rss.beehiiv.com/feeds/2R3C6Bt5wj.xml","https://www.producthunt.com/feed","https://hnrss.org/best","https://simonwillison.net/atom/everything/","https://www.latent.space/feed","https://www.theverge.com/rss/ai-artificial-intelligence/index.xml"]'::jsonb NOT NULL;
