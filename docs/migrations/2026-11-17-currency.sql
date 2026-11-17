-- Per-item currency and subscriptions on cards. Safe to run more than once.
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "currency" text;
ALTER TABLE "instalments" ADD COLUMN IF NOT EXISTS "currency" text;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "currency" text;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "card_id" integer;
DO $$ BEGIN
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
