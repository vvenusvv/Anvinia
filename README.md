# Life OS

A personal assistant dashboard with a daily briefing sent to Discord and saved to Obsidian.

**Phase 1 (built):** dashboard · Finance · Habits · daily briefing · Health data ingest · basic news
**Phase 2 (next):** Insights (newsletters/podcasts → digest to-dos), Health charts
**Phase 3:** Knowledge (note validation, quizzes)

| | |
|---|---|
| Stack | Next.js 15 · Tailwind 4 · Drizzle ORM · Supabase (Postgres + Auth) · Vercel |
| Scheduling | GitHub Actions calls `/api/cron/tick` every 15 min; the app decides what is due |
| AI | Claude API: news selection/summaries, PDF statement extraction |
| Phone data | iOS Shortcuts → `/api/ingest/*` (see [`shortcuts/README.md`](shortcuts/README.md)) |

## Run locally

```bash
npm install
npm run db:seed      # creates .data/pglite with demo data
npm run dev          # http://localhost:3000
```

Without Supabase variables, sign-in is skipped in development. Without other keys, those sections show "not connected".

```bash
npm test             # unit tests (finance maths, streaks, statement parsing, renderers)
npm run lint         # type-check
```

## Deploy

See [`docs/SETUP.md`](docs/SETUP.md).

## Layout

```
app/                 pages, server actions (app/actions.ts), API routes
  api/ingest/*       iOS Shortcuts webhooks (Bearer INGEST_TOKEN)
  api/cron/*         scheduler endpoints (Bearer CRON_SECRET)
lib/
  db/schema.ts       all tables
  modules/           finance, habits, insights logic + queries
  integrations/      weather, discord, github, gmail, caldav, rss, claude
  briefing/          compose → render Markdown / Discord → send
  scheduler.ts       the 15-minute tick
components/          Liquid Glass UI pieces
```
