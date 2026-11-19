-- Anvinia: lets you tick a card payment as paid in the timetable.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Run it BEFORE the new version goes live (the app reads this table).

CREATE TABLE IF NOT EXISTS "card_payments" (
  "id" serial PRIMARY KEY NOT NULL,
  "card_id" integer NOT NULL,
  "statement_date" date NOT NULL,
  "paid_at" timestamp with time zone DEFAULT now() NOT NULL
);

DO $$ BEGIN
  ALTER TABLE "card_payments" ADD CONSTRAINT "card_payments_card_id_cards_id_fk"
    FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "card_payments_unique" ON "card_payments" ("card_id", "statement_date");
