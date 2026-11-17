-- Anvinia: credit cards, card links and briefing delivery errors.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.

CREATE TABLE IF NOT EXISTS "cards" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "last4" text,
  "statement_day" integer NOT NULL,
  "due_day" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "briefings" ADD COLUMN IF NOT EXISTS "delivery_error" text;
ALTER TABLE "instalments" ADD COLUMN IF NOT EXISTS "card_id" integer;
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "card_id" integer;

DO $$ BEGIN
  ALTER TABLE "instalments" ADD CONSTRAINT "instalments_card_id_cards_id_fk"
    FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_card_id_cards_id_fk"
    FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
