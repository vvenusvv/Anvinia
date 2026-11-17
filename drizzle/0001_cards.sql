CREATE TABLE "cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"last4" text,
	"statement_day" integer NOT NULL,
	"due_day" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "briefings" ADD COLUMN "delivery_error" text;--> statement-breakpoint
ALTER TABLE "instalments" ADD COLUMN "card_id" integer;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "card_id" integer;--> statement-breakpoint
ALTER TABLE "instalments" ADD CONSTRAINT "instalments_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE set null ON UPDATE no action;