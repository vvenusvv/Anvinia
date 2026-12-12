# Anvinia progress log

What changed, newest first. Each entry says what you can now do (or what was fixed) and any step you need to take.

## 2026-12-12

- **The nightly Health Shortcut now lets the app pick the device.** Instead of reading steps from the iPhone only, the Shortcut can send the Watch's and the iPhone's steps, exercise minutes, active energy and resting energy side by side. Anvinia keeps whichever device recorded more steps that day, exactly like the history importer, so a Watch day counts the Watch's steps and a day without it counts the iPhone's, with nothing added twice. The reply says which one it kept (`"source":"watch"` or `"iphone"`). Your current Shortcut keeps working unchanged until you switch.
- *Action:* edit the Health Shortcut (and the by-hand one, 2b) as in `shortcuts/README.md` §2: four pairs of Find Health Samples filtered by Source (Watch / iPhone), and the new field names in Get Contents of URL. No database change.
- **Health importer: exercise minutes your iPhone records on its own are no longer dropped.** Newer iPhones write exercise minutes without saying which device they came from, only the phone's name. The importer now looks up which device that name belongs to from its other records, so those minutes count as the iPhone's. In the dry run on your real export (2,278 days, 2020-09-08 to 2026-12-12; 754 days from the Watch and 1,524 from the iPhone), 115 minutes on late-October days are now kept; only 2 records from the Fitness app are still left out. No action needed beyond the import itself.

## 2026-12-11

- **Import your whole Health history in one go.** Export your data from the iPhone's Health app, unzip it on your computer and run `npm run health:import -- path/to/export.xml`. Every past day gets steps, exercise minutes, total kcal (active + resting), weight, body fat and BMI on the Health page. Each day's activity comes from one device, whichever recorded more steps (the Watch on days you wore it, the iPhone otherwise), so nothing is counted twice. Add `--dry-run` to see the days first without sending anything, and `--from` / `--to` to limit the dates. Big exports are fine (about 12 seconds per GB in testing). A day sent again is overwritten, so it's safe to re-run. Steps are in `shortcuts/README.md` §2c.
- *Action:* none needed for the app. To use it, set `APP_URL` and `INGEST_TOKEN` in `.env.local` on your computer, then do a dry run first.
## 2026-11-30 (portfolio)

- **Reels ready to post.** `docs/portfolio/reels/` has the Anvinia reels in two versions: Instagram and Threads (English on top, Traditional Chinese below) and Xiaohongshu (Simplified Chinese on top, English below). Each has a 41-second full reel (logo intro, nine shots, end card on "Anvinia"), four short clips (spending, habits, health, knowledge) and cover images (full and 3:4 for the profile grid). They use light mode and the app's real screens from the demo data, with the captions you confirmed. No change to the app. *Actions: add trending audio inside each app (the videos are silent); post the 9:16 cover or pick a frame in the app.*
- **Reel style samples.** `docs/portfolio/reel-samples/` has an 8-second sample of each animation style for the Instagram, Threads and Xiaohongshu reels (A real screen with big captions, B flat motion graphics, C newspaper look, C+A mix, D real-footage hybrid with a placeholder), plus `compare-all-5-side-by-side.mp4`. All show the same moment, an Apple Pay tap logging itself to the Ledger, so the styles are easy to compare. They are throwaway samples for choosing a style; the page sources are in `src/`. No change to the app. *Action: watch the comparison clip and tell me which style (or mix) to build the full reel in.*
- **Portfolio material.** `docs/portfolio/` now holds `anvinia-portfolio-text.md` (new summary, features, automations, product decisions and screenshot captions for your portfolio page, written to match the app as it is now) and `anvinia-screenshots.zip` (every page in light and dark: desktop screen-sized, desktop full page, and iPhone size, taken from the demo data). No change to the app. *Action: give both files to the session that updates the portfolio page. Check the lines marked **[check]** in the text, since only you know why you built it and what's next. Animations come later.*
- **Discord and Obsidian briefing mockups.** `docs/portfolio/briefing-mockups/` has the daily briefing drawn as a Discord message and as an Obsidian note, in light and dark, built from the app's real briefing output (the raw output is saved beside them). No change to the app. *Action: replace the two briefing images on your portfolio page; the Discord ones now carry the red accent.*
## 2026-12-11

- **Big figures no longer overlap on your phone.** The figure tiles at the top of Finance (Income, Expenditure, Net, Repayments) and on Health (steps, exercise, weight, body fat, BMI) used to run into the next tile once an amount passed about 10,000.00. Now a figure keeps its full size while it fits and shrinks just enough when it's longer, down to a small minimum. If even that isn't enough, it wraps onto a second line. Short amounts look exactly as before, and the desktop layout is unchanged. No action needed.

## 2026-12-04

- **Health page: the calorie column is now called "Total kcal".** It was labelled "Active kcal" but, as you set it up, holds resting + active energy, so the name now says what it is. Nothing is lost: the stored values and the key the Shortcut sends (`activeKcal`) are unchanged.
- **Why steps and calories looked too high, and how to fix it.** The Health Shortcut adds up every sample from every source, so steps recorded by both the iPhone and the Apple Watch were counted twice (about 1.9× the Health app's number). Since you don't wear the Watch every day, the recipe now reads steps from the **iPhone only**, and adds Resting Energy to Active Energy for the total. `shortcuts/README.md` §2 and the setup manual describe the rows. The server code is unchanged.
- *Actions:* (1) In your Health Shortcut, add *Source is your iPhone* to the Steps row, add a Resting Energy row (Sum), and set `kcal` to active + resting (also in the by-hand catch-up Shortcut, 2b). (2) Re-run the by-hand Shortcut for the days you want corrected; sending a day again overwrites it. (3) Check Health → Resting Energy → Data Sources & Access and filter on a single source if more than one is listed.

## 2026-12-02

- **Repository tidied for going public.** The README is now a short overview, feature list and deployment summary; the decision log moved to `docs/DECISIONS.md`. Removed the developer-only files (`.claude/` tool folder, the handoff notes, old plans and specs, the improvements list and outdated screenshots), and replaced the live address, GitHub username and vault name in the docs with placeholders (`your-app.vercel.app`, `your-username`, `your-vault`). The Obsidian steps in `docs/SETUP.md` are now generic. The app is unchanged. *Action: in cron-job.org, your Shortcuts and your GitHub Actions secret, keep using your own real address.*
- **The sign-in page and manuals no longer say how many digits the code has.** The email code is longer than 6 digits, so the login page now just says "Enter the code sent to you" (the box that showed `123456` now shows `Code`), and both manuals say "the code from the email". Signing in itself is unchanged: the app already accepted codes of 6 to 10 digits. No action needed.
- **Two plain-language manuals.** `docs/USER-MANUAL.md` explains every page of Anvinia step by step, and `docs/SETUP-MANUAL.md` takes a complete beginner from nothing to a working copy: first a safe try-out on their own computer with demo data, then the online setup (Supabase, Vercel, scheduler) and each optional connection (Discord, Gemini, Obsidian, Gmail, Apple Calendar, iPhone Shortcuts), with troubleshooting. Both are written for readers with no technical background. The older `docs/SETUP.md` stays as the short reference. Both manuals are also ready to print or share as PDFs in `docs/pdf/` (`USER-MANUAL.pdf`, `SETUP-MANUAL.pdf`), with screenshots of the real app. *To rebuild the PDFs after editing a manual: `node scripts/build-manual-pdfs.mjs` (needs pandoc and Playwright's Chromium).* No change to the app; no action needed.

## 2026-11-30

- **Handoff notes** were added for picking the work up in a new chat. No change to the app.
- **Knowledge is built.** Share a YouTube or Apple Podcasts link (or a web page, pasted text, or a PDF or text file up to 4 MB) and Anvinia makes a transcript, a summary and key points in the background. Find them on the new **Knowledge** page, and the summary is saved to your vault under `90 Anvinia/Knowledge/`. Spotify links aren't supported, because Spotify doesn't give out its audio.
- **Check your notes.** Open a note from `30 Knowledge/` on the Knowledge page and tap Check. Each claim comes back as right, wrong or couldn't verify, with the quote or link behind it, plus the points your note missed. It checks against the source named in the note's `source:` property, or else the first link in the note, and against a Google search when there's neither or the source can't be fetched. If the source itself failed earlier, the check goes straight to a web search; Retry on the source page picks the source up again from the step that failed. The note itself only gets a `checked:` date; the results stay in Anvinia.
- **Flashcards.** Claims you got wrong and points you missed become flashcards, as do up to 8 claims you got right, and so can key points from a source. Review them daily on the Knowledge page (1, 3, 7, 21, 60 then 120 days apart, up to 15 new cards a day). The daily briefing shows "🧠 N cards due" when there are any.
- **Good to know.** Each summary's file name in the vault ends with the source number, for example `2026-11-30 Sleep better (12).md`, so two sources with the same title on the same day never overwrite each other. A source that keeps stopping mid-way (the server cut it off three times) is marked failed with "Stopped responding (timed out)" instead of retrying forever; Retry carries on from where it stopped. The Discord message for a failed source shows the reason under the title.
- **Demo data.** `npm run db:seed` adds a made-up sleep podcast, a checked note and 12 flashcards, so the Knowledge page looks lived-in.
- *Actions, in order:*
  1. Run `docs/migrations/2026-11-26-knowledge.sql` in the Supabase SQL editor **before** this version goes live.
  2. Check that Vercel allows 300 s functions (Project → Settings → Functions). If it doesn't, tell Claude so the transcript windows can be shortened.
  3. Build the Share Shortcut (`shortcuts/README.md` §3).
  4. Put your notes in `30 Knowledge/`, with a `source:` property where you have a link.

## 2026-11-27

- **Front page and Finance no longer spill off the side of the phone.** A long amount, a foreign-currency figure, or a long task or transaction name used to widen the whole page so you had to scroll sideways. Everything now stays inside the screen: long figures shrink a little on small phones, and long names and amounts wrap or shorten. Checked at 320, 360 and 390 px wide. No action needed.
- **New app icon.** A bold black serif "A" with a small red rule on newsprint, matching the newspaper look, replacing the blue tile. It shows in the browser tab, on the iPhone home screen and as the installed app icon. *Action: if you added Anvinia to your home screen, remove it and add it again to see the new icon (iOS caches the old one).*

## 2026-11-26

- **Discord messages now carry the red accent.** The daily briefing, its news highlights, the weekly trends summary and habit reminders all show the same deep red (#9E2B25) side bar as the app, instead of the old blue. The wording is unchanged. No action needed.
- **New look: Anvinia is now laid out like a newspaper.** Warm paper, black ink rules, headings in Cambria (or its twin Caladea on iPhone and Mac) and a single deep-red accent, in light and dark. Home is now the **Front page**: the Anvinia nameplate, your headline "Eventually it will be good enough, and next time will be even better", a short summary of the day written from your own data (events, tasks, what's next, overdue, money going out, habits), weather, clock and the briefing status, then numbered columns for the Timetable, the Ledger (this month's spending by category and what comes out next) and Habits & body (check-ins, steps, weight and your goal of the year), the projects on your desk and the news. On a computer the blue sidebar is replaced by section links under the nameplate, with the light/dark switch beside it; on the phone the tab bar starts with Front page. Every other page uses the new headings, figures and buttons; nothing about your data changed. No action needed.
- **Knowledge module planned (nothing changes in the app yet).** Agreed design: share a YouTube or Apple Podcasts link (or paste text, or upload a PDF) and get a transcript, summary and key points in Anvinia and Obsidian; tap Check on a note in `30 Knowledge/` to see which claims are right, wrong or missing, checked against the source or a Google search; daily flashcard review with a "🧠 cards due" line in the briefing.. No action needed until it's built.

## 2026-11-25

- **Projects, Achievements and Notes.** *Projects*: keep several projects open at once, each with a checklist of tasks, optional notes and optional due dates; mark a project done to tuck it away and reopen it later. Your reminders are now called *tasks* (on Home and in the briefing, which says "⏰ Tasks" and shows the project name next to a task that belongs to one); the ones you already have stay as they were, as tasks with no project. *Achievements*: yearly goals and a long-term list. Tick a goal, or give it a number to count towards (for example 14 of 24 books) and tap +1 as you go; it ticks itself at the target. *Notes*: jot ideas in plain text, search them, pin the ones you want on top, and type `[ ]` at the start of a line to get a checkbox you can tap. The Home "New task" form has a small hint that undated project tasks show on Projects, and a task whose project no longer exists (or is done) is saved without a project instead of failing. The phone tab bar is now Home, Projects, Notes, Finance, Habits and More; More lists Achievements, Health, Insights, Knowledge and Settings. The desktop sidebar lists every module. `npm run db:seed` adds demo projects, goals and notes. *Action: run `docs/migrations/2026-11-25-projects-goals-notes.sql` in the Supabase SQL editor before this version goes live.*

## 2026-11-24

- **Habit reminders now carry the app's blue.** The Discord habit reminder shows the same steel blue as the daily briefing, as a coloured side bar. The wording is unchanged. No action needed.

## 2026-11-23

- **Send Health data for a chosen day.** A new Shortcut (`shortcuts/README.md` §2b) asks which day, or sends yesterday if you just tap Done, so you can fill in a night the 23:30 automation missed. Recipe 2 also has a short checklist for when the automation stops running. Using the same `CRON_SECRET` value in another project doesn't affect the Shortcuts, which use `INGEST_TOKEN`. *Actions: build the new Shortcut on your iPhone. Optional: give the other project its own secret, since anyone who has it can currently trigger Anvinia's briefings.*

## 2026-11-21

- **Demo data now includes a weekly trends summary.** `npm run db:seed` adds a made-up AI and tech-tools trends summary, so the Insights page shows every feature in demo screenshots. Used to refresh the portfolio screenshots (desktop and iPhone, light and dark) and the page write-up, shared outside the repo as before. No action needed.

## 2026-11-20

- **Light and dark mode switch.** Pick System, Light or Dark at the bottom of the sidebar (desktop) or under Appearance in Settings (phone and desktop). System follows your device, as before. Each device remembers its own choice, and the browser bar follows it. Discord messages (briefing, news, weekly trends) now use the same blue for their side stripe. No action needed.
- **New colour: steel blue.** The yellow is replaced by `#75A0B3` in the sidebar, tab bar, highlights, badges and charts, with a slightly dimmer blue in dark mode. Backgrounds and greys now have a faint cool tint to match. The app icon is blue too, with a smaller "A". *To see the new icon on your iPhone home screen, remove Anvinia from the home screen and add it again from Safari: iOS keeps the old icon otherwise.*
- **Fixed: a purchase's category name had to match capitals exactly.** A Shortcut sending `"category": "dining"` now files the purchase under Dining instead of leaving it uncategorised. No action needed.
- **Fixed: new habits looked half-missed on their first day.** The day a habit (or a card-billed subscription) was added is now worked out in your time zone, not UTC, so a habit added in the morning in Hong Kong no longer counts the day before as missed. No action needed.
- **Tidier sign-in check and clean-up.** Pages and actions now share one allowed-email check (an unset `ALLOWED_EMAILS` can no longer let an account with no email through the page check); the diagnostic page counts transactions without loading them all; two unused packages are removed. No action needed.
- **Fixed: repeat purchases were lost.** Two Apple Pay purchases with the same amount at the same shop on the same day (say, two coffees) were saved as one, and so were same-amount purchases at shops with non-Latin names (e.g. スターバックス and ローソン). Now only a resend within the same minute counts as a duplicate. Also fixed: two manual entries with a long description, the same amount and the same date could fail to save. *No action needed. Purchases lost before this fix are not recovered: add any you notice by hand.*
- **Fixed: a briefing that failed to reach Discord was never retried.** If Discord was down at briefing time, that day's briefing stayed unsent. Now the scheduler tries again on the next ticks, 3 tries in all (the weekly trends summary works the same way). No action needed.

## 2026-11-19

- **Health charts.** The Health page now has two 12-month charts: your weight (one dot per weigh-in) and your exercise minutes per week, each with a trend line and one line saying which way it's heading (e.g. "▼ 2.1 kg over 12 months"). Fixed: the Health Shortcut was copying your last weigh-in onto every day. *Actions, in order: (1) in the nightly Health Shortcut, add "Start Date is today" to the weight, body fat and BMI steps (`shortcuts/README.md` §2); (2) wait for Vercel to show the new version as Ready; (3) run `docs/migrations/2026-11-19-scale-copies.sql` in the Supabase SQL editor, once. The one-year catch-up Shortcut was dropped (too fiddly on the iPhone), so the charts fill in as data arrives: weight after 3 weigh-ins, exercise after 3 full weeks.*
- **Exercise minutes on the Health page.** The Health Shortcut can now send your Apple Watch exercise minutes (運動分鐘). The Health page shows the daily average this week (with the change from last week) and an Exercise column in the last 14 days. Workouts, sleep and resting heart rate are removed, because the Shortcut can't send them (Shortcuts has no Workouts type). *Actions: (1) run `docs/migrations/2026-11-19-exercise.sql` in the Supabase SQL editor before this version goes live; (2) add the exercise step to the Health Shortcut (see `shortcuts/README.md` §2); (3) once Vercel shows the new version as Ready, run `docs/migrations/2026-11-19-health-cleanup.sql`. This permanently deletes the old workouts, sleep and resting heart rate data.*
- **Gemini "busy" errors retry once.** When Gemini answers "high demand" (503), the app waits 3 seconds and tries again before giving up. This helps both the weekly trends and the daily news. No action needed.
- **Weekly AI & tech-tools trends.** Every day the app saves new posts from seven AI and tech-tools feeds (TLDR AI, The Rundown AI, Product Hunt, Hacker News, Simon Willison, Latent Space, The Verge AI). Once a week, on the day and time you choose in Settings (default Sunday 09:00), Gemini writes 3–5 trends, each seen in at least two sources, plus up to 5 new tools worth a look. You get it on Discord, in Obsidian under `90 Anvinia/Weekly Trends/`, and at the top of the Insights page. "Send this week's trends now" (Settings or Insights) runs it straight away. Clearing the trends feeds turns it off. The first summary only covers the days collected since launch. *Action: run `docs/migrations/2026-11-19-weekly-trends.sql` in the Supabase SQL editor before this version goes live, then set your day and time in Settings.*
- **Tick card payments as paid.** Each card payment in the timetable has a tick box. Ticking it crosses the payment out (it stays visible) and leaves it out of the morning briefing; tick again to undo. *Action: run `docs/migrations/2026-11-19-card-payments.sql` in the Supabase SQL editor before this version goes live.*
- **No more zero-amount card payments.** The timetable and the briefing now skip a card payment when there's nothing to pay on that statement. It appears as soon as a charge lands on it. No action needed.

## 2026-11-18

- **Portfolio pack.** The demo data (`npm run db:seed`) now fills every module with made-up London/GBP data: two cards, foreign-currency spending, habit streaks, 14 days of health and body data, news and a sent briefing. Used to produce the portfolio screenshots and write-up (shared as a zip, not stored in the repo). Also fixed two out-of-date labels: the Settings scheduler row now says cron-job.org every 15 min, and the dashboard's "waiting" note says every 15 minutes.
- **Obsidian vault is live on the Mac and iPhone**, synced through the private `your-vault` repo with the Obsidian Git plugin. Folders: `00 Inbox`, `01 Daily`, `10 Projects`, `30 Knowledge`, `40 Archive`, `90 Anvinia/Daily Briefings`, `Templates`, `Attachments`. Setup steps are in `docs/SETUP.md` §5. *Two GitHub tokens (Vercel's and the devices') expire in a year: renew them before then.*
- **Briefings now save to Obsidian.** Each morning's briefing is also saved as a Markdown file in the private `your-vault` repo, under `90 Anvinia/Daily Briefings/`. Next step: connect the vault to Obsidian on the Mac and iPhone.
- **News arrives an hour before the briefing** (06:30 for a 07:30 briefing) instead of just after midnight, so it's fresher. Until then the dashboard shows no news for the day.
- **Removed the hidden Claude news option.** Gemini is the only AI for news summaries now. No action needed.
- **Database tidy-up.** Removed the leftovers of features already taken out: statement uploads, the fixed-cost flag and Apple Reminders sync. *Action: once Vercel shows the new deployment as Ready, run `docs/migrations/2026-11-18-cleanup.sql` in the Supabase SQL editor. This permanently deletes that unused data.*
- **Gmail fixed for an empty inbox.** When the Primary tab has no unread mail, Google sends back an empty reply, and the app treated that as an error ("Gmail not connected"). The briefing now shows "0 unread in Primary". No action needed.
- **Clearer Gmail errors.** The briefing showed "Gmail: Unexpected end of JSON input", which hid what Google actually replied. It now shows the HTTP status and Google's message (e.g. "Google OAuth 400: invalid_grant"). *Action: tap Settings → "Send today's briefing now" and send me the new Gmail line.*
- **cron-job.org is now the scheduler** (every 15 minutes), with GitHub Actions kept as a backup every 2 hours (about 360 of the 2,000 free Actions minutes a month). Briefings and habit reminders arrive within ~15 minutes of their set time. Setup steps are in `docs/SETUP.md`.
- **Wallet Shortcut asks for a category.** After an Apple Pay tap, the app replies with the saved transaction, a ready-made prompt (e.g. "HK$45.50 · Pacific Coffee · Visa") and your category list; the Shortcut shows a picker and saves your choice through the new `/api/ingest/transaction/category` endpoint. The Shortcut can also send `cardNumber` (full number or last 4) to link the right card. *Action: update the Wallet automation (see `shortcuts/README.md`).*
- **In-app Apple Pay payments:** iOS only runs Shortcuts automations for card taps, not for Apple Pay inside apps or websites. Added a "Log payment" Shortcut recipe for logging those by hand in a few seconds.
- **Cleaner modules.** Removed the explanatory subtitles and footnotes from Finance, Habits, Health, Insights and Knowledge.
- **This log.** Every change is now recorded here.
- **Scheduler fixed.** A trailing `/` in the `APP_URL` GitHub secret made every scheduled run hit a redirect, so the morning briefing silently stopped after the rename. The scheduler now strips the slash and marks the run failed on any non-200 answer. GitHub also only ran the schedule 2–4 times a day, so cron-job.org (every 15 minutes) is now the recommended trigger.
- **Gmail** counts unread mail in the Primary tab only.

## 2026-11-17

- **Renamed to Anvinia**. New favicon and home-screen icons.
- **Credit cards:** add cards with their own statement and payment-due days; link transactions, instalments and subscriptions to a card; see the current cycle and last statement totals. Card payments appear in the timetable and briefing.
- **Editing:** transactions, instalments and subscriptions can be edited.
- **Currency per item:** transactions, instalments and subscriptions each have a currency; totals convert to the Settings currency at the daily rate (open.er-api.com).
- **Dashboard:** Undo for a ticked reminder, overdue reminders marked, a "nothing left today" line, and a briefing status row (sent / not sent and why).
- **News summaries with Gemini** (Flash-Lite), used when no Claude key is set.
- **Shortcuts send the token in the JSON body** (`token` field). A token pasted into a header broke requests on iOS.
- **Health:** import weight, body fat and BMI (new Body card); fields not sent are no longer cleared; repeated workouts are stored once. Sleep and resting heart rate are no longer shown.
- **Removed:** Apple Reminders sync, CSV/PDF statement import, the fixed-cost checkbox, and Claude from the Settings list.
- **Sign-in page** explains the app and the code sign-in steps.
- **Mobile fixes:** date and time inputs no longer overflow on phones; the habits week row wraps.

## 2026-11-16

- **Redesign:** the dashboard became a "printed timetable" (yellow shell, ruled panels), with a recorded design system.
- Added design skills and a list of suggested improvements.

## 2026-11-15

- **Deployed** on Vercel (Tokyo) with Supabase; GitHub Actions scheduler turned on.
- **Sign in with an email code** (works in the home-screen app and any browser).
- News is fetched every morning.
- Fixes for pages hanging in production: weather streams in with a fallback provider, and the database connection was made reliable. Added `/api/health` diagnostics and an error page.

## 2026-11-14

- **Phase 1 built:** dashboard, Finance (income and spending, subscriptions, instalments, monthly repayment), Habits (log, streaks, reminders), Health data ingest, basic news, and the daily briefing to Discord and Obsidian.
