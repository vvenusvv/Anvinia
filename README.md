# Anvinia

A private, single-user personal dashboard laid out like a newspaper. It gathers your money, habits, health, projects, notes and news in one place and sends a daily briefing to Discord and Obsidian.

## Features

- **Front page:** a summary of your day with weather, a timetable of events, tasks and bills, spending, habits and news
- **Projects and Achievements:** checklists with due dates, and yearly goals you tick or count towards
- **Notes:** plain-text notes that save as you type, with pinned notes, search and checklists
- **Finance:** income and spending by month and category, subscriptions, instalments, credit cards, multiple currencies, and Apple Pay purchases logged by an iOS Shortcut; large totals shrink to fit on a phone instead of overlapping
- **Habits:** daily check-ins, streaks and Discord reminders
- **Health:** weight, exercise, steps, total calories (resting + active) and body trends from Apple Health, via an iOS Shortcut that sends the Watch's and iPhone's figures and lets the app keep whichever device recorded more steps that day (no double counting), plus a one-off importer for your whole history from a Health export (`npm run health:import`)
- **Insights:** daily news from your RSS feeds, summarised by Gemini, plus a weekly AI and tech-tools summary
- **Knowledge:** turn YouTube, Apple Podcasts, web pages and files into transcripts and summaries, check your notes against their sources, and review flashcards
- **Daily briefing:** weather, events, tasks, bills, news and unread Gmail, sent to Discord and saved to an Obsidian vault
- **Light and dark mode**, and installable on a phone's Home Screen

## Deployment

Anvinia runs on Next.js, Supabase (database and sign-in) and Vercel. Every integration except the database is optional.

1. Create a Supabase project and run `DATABASE_URL="postgres://…" npm run db:migrate` to create the tables.
2. Import the repo into Vercel and add the variables from [`.env.example`](.env.example): the database and Supabase keys, `ALLOWED_EMAILS` (the only addresses that can sign in), `APP_URL`, and two secrets, `INGEST_TOKEN` and `CRON_SECRET`.
3. Add a scheduler that calls `POST /api/cron/tick` every 15 minutes with `Authorization: Bearer <CRON_SECRET>` (cron-job.org, plus the included GitHub Actions workflow as a backup).
4. Optionally connect Discord, Gemini, Obsidian, Gmail, Apple Calendar and the iPhone Shortcuts.

Full step-by-step guides: [Setup Manual](docs/SETUP-MANUAL.md) (also as [PDF](docs/pdf/SETUP-MANUAL.pdf)), [User Manual](docs/USER-MANUAL.md) ([PDF](docs/pdf/USER-MANUAL.pdf)), the short reference [`docs/SETUP.md`](docs/SETUP.md) and the iPhone recipes in [`shortcuts/README.md`](shortcuts/README.md) (§2c covers importing past Health data from an export).

To try it locally with demo data: `npm install`, `npm run db:seed`, `npm run dev`, then open http://localhost:3000.

Changes are logged in [`docs/CHANGELOG.md`](docs/CHANGELOG.md) and design decisions in [`docs/DECISIONS.md`](docs/DECISIONS.md).
