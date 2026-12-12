# Decision log

Why things are the way they are, newest decisions mixed in by date.

| Date | Decision | Why |
|---|---|---|
| 2026-12-12 | The nightly Health Shortcut sends Watch and iPhone figures in separate flat fields (`watchSteps`, `iphoneSteps`, …) and the route keeps the device with more steps, reusing the importer's `pickSource`; plain `steps`/`activeKcal`/`exerciseMin` still accepted; the chosen device isn't stored | owner chose to let the app decide rather than branch inside the Shortcut; one rule for imported and new days; flat keys are far easier to set up in Shortcuts than nested dictionaries; storing the device would need a migration for no current use |
| 2026-12-11 | Past Health data imported from the Health app's `export.xml` by a script (`npm run health:import`) that posts to `/api/ingest/health`; each day's steps, exercise and energy come from whichever of Watch or iPhone recorded more steps; weight, body fat and BMI are the day's latest reading; days are the local start date | Shortcuts send one day at a time; posting to the route keeps validation and the overwrite rules in one place and needs no database password on the computer; "more steps" picks the Watch on days it was worn and the iPhone on days it wasn't (or was worn briefly) without double counting; the file is read line by line so multi-GB exports work, with no new package |
| 2026-12-11 | Stat tile figures size themselves to the tile width and character count (CSS container units, 16–30px), wrapping as a last resort | a fixed 30px figure overflowed half-width phone tiles past ~10,000.00; shrinking every figure would have made short amounts smaller for no reason |
| 2026-12-04 | Health Shortcut reads steps from the iPhone only; the calorie column is "Total kcal" (resting + active) but keeps the `activeKcal` column and API key | the Watch isn't worn daily and summing all sources counted steps twice (~1.9×); renaming the column would need a migration and break the existing Shortcut for no gain |
| 2026-12-02 | README cut to overview, features and deployment; decision log moved here; developer-only files and personal addresses removed before making the repo public | a public repo should be short to read and carry no personal details; history was scanned and held no secrets |
| 2026-11-17 | Vercel + Supabase Postgres; Gmail read-only | owner's call |
| 2026-11-26 | Redesign as a personal newspaper (chosen over a bento-tile layout from two mock-ups); Home renamed Front page | owner found the timetable look too basic |
| 2026-11-26 | Headings in Cambria with Caladea as the web font; Public Sans for text; paper `#F4EFE4`, ink `#1C1A16`, accent `#9E2B25` | owner's call; Cambria only ships with Windows/Office, and Caladea has the same metrics so iPhone and Mac match |
| 2026-11-26 | Front page headline is fixed in code, not a setting | owner's call; no migration needed |
| 2026-11-27 | Page grids declare `grid-cols-1` below `lg` and cards carry `min-w-0` | an implicit grid column grows to its widest child, so one long figure or row stretched Front page and Finance past the phone screen |
| 2026-11-27 | App icon: ink serif A with a press-red rule on newsprint (chosen over an ink tile and a double-rule monogram) | the old blue tile no longer matched the newspaper look; stays legible at 16px |
| 2026-11-26 | Discord embeds use the press red `#9E2B25` (one constant, `lib/brand.ts`) | match the app's new accent |
| 2026-11-18 | cron-job.org every 15 min, GitHub Actions as a 2-hour backup | GitHub ran the schedule only 2–4 times a day |
| 2026-11-18 | Gemini only (`gemini-flash-lite-latest`, minimal thinking) | fast enough for the 60 s scheduler limit |
| 2026-11-18 | Briefings saved to a private Obsidian vault repo | Obsidian is the knowledge centre |
| 2026-11-19 | Card payments: zero totals hidden, paid ones crossed out | no autopay on any card |
| 2026-11-20 | Theme colour `#75A0B3` (dimmed to `#5F8A9D` in dark mode), dark text on it | owner's call; white text on this blue fails contrast (2.8:1). Replaced 2026-11-26 |
| 2026-11-20 | Light/dark switch saved in the browser (per device), not a cookie or the database | applies before the page draws without making every page server-rendered; no migration |
| 2026-11-19 | Weekly trends instead of a newsletter/podcast to-do list | the unread pile was the problem; a short summary is enough |
| 2026-11-19 | Exercise minutes instead of workouts; unused Health fields removed | Shortcuts can't read workouts; only show what the Shortcut sends |
| 2026-11-19 | Health charts drawn by the app (no chart library), 12 months, straight trend line, no targets | the owner wants the direction at a glance; keeps the page light on the iPhone |
| 2026-11-20 | A Shortcut purchase is a duplicate only if resent within the same minute | the Shortcut sends no time, so a same-day rule dropped real repeat purchases |
| 2026-11-20 | A briefing or weekly summary that Discord rejects is retried on later ticks, 3 tries in all | Discord outages lost the day's briefing; the cap stops endless retries on a broken webhook |
| 2026-11-24 | Habit reminders sent as an embed in the theme blue `#75A0B3` | plain Discord text has no colour bar; matches the briefing |
| 2026-11-23 | Missed Health nights are re-sent by a by-hand Shortcut for a chosen day, no new code | the ingest endpoint already accepts a `date`; a re-send overwrites, so it is safe to repeat |
| 2026-11-25 | Reminders became tasks in the same table (project, order and done-time columns added) | existing reminders, the Home timeline and the briefing keep working with no data copy |
| 2026-11-25 | Notes checklists are typed `[ ]` / `[x]` lines in one plain-text body, no editor library | stays close to Markdown so it pastes into Obsidian cleanly; light on the phone |
| 2026-11-25 | Goals are a plain tick or a count towards a target, which ticks itself at the target | "read 24 books" needs progress; no project link keeps setup short |
| 2026-11-25 | Phone tab bar: Home, Projects, Notes, Finance, Habits, More (owner's option B) | six tabs fit at 390px; rarely used modules live under More |
| 2026-11-25 | Notes live in Anvinia, not Obsidian | quick jotting on the phone; Obsidian stays the knowledge centre, no sync built |
| 2026-11-26 | Knowledge transcripts by Gemini in the background (YouTube link read directly; Apple Podcasts audio uploaded to Gemini), in 20-minute windows on a 300 s worker route | no new account or cost; a transcription service can replace just that step later if accuracy falls short |
| 2026-11-26 | Note checks: against the source when it can be fetched, otherwise Gemini + Google Search; claims without a quote or link shown as "couldn't verify" | the owner's notes also come from books and papers with no transcript; never invent a verdict |
| 2026-11-26 | Check results kept in Anvinia; the note only gets a `checked:` date property | owner's call; avoids Obsidian Git conflicts while editing on the phone |
| 2026-11-26 | Testing by flashcards on fixed spaced intervals (1, 3, 7, 21, 60, 120 days), 15 new cards a day | owner chose spaced review and flashcards; fast on the phone |
| 2026-11-26 | Apple Podcasts links only (no Spotify); generated summaries saved under `90 Anvinia/Knowledge/`, notes read from `30 Knowledge/` | Spotify doesn't expose audio; keeps generated files out of the notes to check |
| 2026-12-02 | Manuals written as two new files, with the short `SETUP.md` kept | beginners need every step and a safe try-out path; the owner still needs a quick reference |
| 2026-12-02 | Manual PDFs built from the Markdown with pandoc and Chromium; screenshots copied from the portfolio repo and shrunk to JPEG (about 1.6 MB) | one source for the text, no new dependency in `package.json`, and the images are real screens of the app |
| 2026-11-30 | A note check whose source already failed goes straight to a web search; Retry on the source page picks the source up again from the step that failed | saves YouTube quota |
