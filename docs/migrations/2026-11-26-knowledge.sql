-- Anvinia: Knowledge module (sources, background jobs, note checks, flashcards).
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Run it BEFORE the new version goes live (the app reads these tables).
-- Note: the flashcards table is called "flashcards" because "cards" is already the credit cards table.

CREATE TABLE IF NOT EXISTS "flashcards" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" integer,
	"check_id" integer,
	"note_path" text,
	"front" text NOT NULL,
	"back" text NOT NULL,
	"step" integer DEFAULT 0 NOT NULL,
	"due_on" date NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	"last_reviewed_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "knowledge_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"ref_id" integer NOT NULL,
	"step" text NOT NULL,
	"state" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "knowledge_sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"url" text,
	"title" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"error" text,
	"transcript" text,
	"summary" text,
	"key_points" jsonb,
	"duration_s" integer,
	"obsidian_path" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "note_checks" (
	"id" serial PRIMARY KEY NOT NULL,
	"path" text NOT NULL,
	"sha" text NOT NULL,
	"source_id" integer,
	"mode" text,
	"status" text DEFAULT 'queued' NOT NULL,
	"result" jsonb,
	"checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

DO $$ BEGIN
	ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_source_id_knowledge_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."knowledge_sources"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
	ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_check_id_note_checks_id_fk" FOREIGN KEY ("check_id") REFERENCES "public"."note_checks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
	ALTER TABLE "note_checks" ADD CONSTRAINT "note_checks_source_id_knowledge_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."knowledge_sources"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "flashcards_due_on_idx" ON "flashcards" USING btree ("due_on");
CREATE INDEX IF NOT EXISTS "knowledge_jobs_status_locked_idx" ON "knowledge_jobs" USING btree ("status","locked_until");
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_sources_url_unique" ON "knowledge_sources" USING btree ("url");
