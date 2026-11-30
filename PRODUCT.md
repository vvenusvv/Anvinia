# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the owner. They use it on a phone (installed PWA) for check-offs through the day and on a desktop for review, about equally.

## Product Purpose

A personal assistant dashboard that gathers money, habits, health, projects, goals, notes, news and the calendar in one place, and sends a daily briefing to Discord and Obsidian. The home dashboard's job is a status overview: one glance at where things stand. Detailed work happens inside each module.

## Positioning

It merges the owner's own sources (Apple Pay purchases, subscriptions, instalments, credit cards, CalDAV calendar, health data, chosen news feeds) into one timeline and one briefing, on infrastructure they control.

## Operating Context

- Modules: Projects, Notes, Achievements, Finance, Habits, Health, Insights, Knowledge, Settings. On the phone, Projects, Notes, Finance and Habits have tabs and the rest sit under More.
- Phone data arrives through iOS Shortcuts calling `/api/ingest/*`.
- A scheduler tick every 30 minutes decides what is due; the daily briefing goes to Discord and is saved as Markdown.
- Sign-in is a 6-digit email code (Supabase), limited to allowed emails.

## Capabilities and Constraints

- Stack: Next.js 15, Tailwind 4, Drizzle ORM, Supabase, Vercel; PGlite locally.
- Built: dashboard, Finance, Habits, Projects, Achievements, Notes, daily briefing, Health ingest, news, weekly AI & tech-tools trends, Health charts, Knowledge (transcripts and summaries, note checks, flashcard review).
- Sections without credentials show "not connected".

## Brand Commitments

None binding. The name, icon, themes and current look are all open to change; data and functions must stay.

## Evidence on Hand

Seeded demo data (`npm run db:seed`) and screenshots in `docs/screenshots/`. No external users, testimonials or metrics exist.

## Product Principles

1. Status first: the dashboard answers "where do things stand" before offering actions.
2. One timeline: money events and calendar events belong together.
3. Works equally on phone and desktop.
4. Honest about gaps: an unconnected source says so.
