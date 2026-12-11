# Anvinia: text for the portfolio page

For https://vvenusvv.vercel.app/projects/anvinia. Written to replace the current copy, which still describes the old blue sidebar look and lists Knowledge as "planned". Everything below matches the app as of 30 Nov 2026.

Facts come from `README.md`, `PRODUCT.md` and `docs/CHANGELOG.md`. Lines marked **[check]** are my wording of something only you know (why you built it, what's next); change them freely. The screenshots are in `anvinia-screenshots.zip` (see the table at the bottom).

---

## Header block

- **Role:** Designer and developer (solo)
- **Status:** In daily use
- **Year:** 2026
- **Stack:** Next.js 15, Tailwind 4, Drizzle ORM, Supabase (Postgres + Auth), Vercel, Gemini API, iOS Shortcuts

## Card on the projects list (one line)

A personal newspaper for one life: money, habits, health, projects and a daily briefing sent to Discord and Obsidian.

## Summary

Anvinia is a personal assistant dashboard laid out like a daily newspaper. It gathers my money, habits, health, projects, goals, notes, news and calendar in one place, and every morning it sends a briefing to Discord and saves it to my Obsidian vault. It is built for one user, me, and I use it on my phone and on a desktop about equally.

## The problem **[check]**

My day was spread across apps that never talked to each other: Apple Pay for spending, a subscriptions list in my head, a calendar, Apple Health, a pile of unread newsletters, notes in three places. I wanted one view that answers "where do things stand today?" before I open anything else, and I wanted the data to arrive on its own instead of being typed in.

## The solution

One timeline and one briefing. Purchases from Apple Pay, subscriptions, instalments, credit card bills and calendar events sit in the same Timetable. Health data arrives from my Apple Watch and smart scale through iOS Shortcuts. News is picked and summarised by Gemini. Each morning the lot is composed into a briefing and sent to Discord and Obsidian. It runs on infrastructure I control, and a section whose source isn't connected says "not connected" instead of showing made-up numbers.

---

## Features

**01 Front page**
The home page is laid out like a newspaper: a nameplate, a fixed headline ("Eventually it will be good enough, and next time will be even better") and a one-line summary of the day written from my own data, for example "Today: 3 tasks. Next up: Call mum at 11:00. 1 task is overdue. 1 of 4 habits done." Beside it are the weather, the clock and whether this morning's briefing was sent. Below are numbered columns: the Timetable (a week or a month of events, tasks and bills), the Ledger (this month's spending by category and what comes out next) and Habits & body. Open projects and the day's news sit underneath.

**02 Projects**
Several projects open at once, each a checklist of tasks with optional due dates and notes. Tasks without a project stay loose. A finished project is tucked away and can be reopened. Dated tasks also appear in the Timetable and the morning briefing, with the project name beside them.

**03 Achievements**
Goals for this year, later years and the long term. A goal is a plain tick, or a count towards a target ("Read 24 books", 14 of 24) with +1 and −1 buttons. It ticks itself when the target is reached.

**04 Notes**
Plain-text notes that save as you type. Pin the ones that matter, search the rest. A line starting `[ ]` becomes a tappable checkbox. The text stays close to Markdown, so it pastes into Obsidian cleanly.

**05 Finance**
Income and spending by month and category, with a currency per item converted to my home currency. It tracks subscriptions, instalment plans (for example 5 of 12 paid, £524.44 left) and credit cards, including statement dates, payment due dates and a tick for "paid". Apple Pay purchases are logged by an iOS Shortcut with a category picker, so a tap at a terminal is recorded without me typing anything.

**06 Habits**
Daily check-ins with current and best streaks and a 30-day completion rate, plus a Discord reminder at a set time for each habit. A habit can run on chosen weekdays only.

**07 Health**
Two 12-month charts, weight (every weigh-in) and weekly exercise minutes, each with a straight trend line and the direction it points ("▼ 2.1 kg over 12 months"). Steps, exercise minutes and active energy come from the Apple Watch, and weight, body fat and BMI from the smart scale, all through Apple Health. The charts are drawn by the app itself, with no chart library. A by-hand Shortcut re-sends any chosen day if a night was missed.

**08 Insights**
Daily news from my own RSS feeds, picked and summarised by Gemini an hour before the briefing. Once a week, at a day and time I set, it also writes a short AI and tech-tools summary: three to five trends from several sources, plus new tools worth a look. Both go to Discord and Obsidian.

**09 Knowledge**
Share a YouTube or Apple Podcasts link, a web page, pasted text or a PDF from the iPhone Share sheet, and Gemini makes a transcript, summary and key points in the background. The summary is saved to my Obsidian vault. Then it tests me: a daily flashcard review on fixed spaced intervals (1, 3, 7, 21, 60 and 120 days), with "🧠 N cards due" in the morning briefing.

**10 Note check**
Pick a note from my Obsidian Knowledge folder and tap Check. Each claim comes back as right, wrong or couldn't verify, with the quote or link behind it, plus the points my note missed. It checks against the note's named source when it can fetch it, and against a Google search when it can't. Claims without evidence are shown as "couldn't verify" rather than guessed.

**11 Daily briefing**
Every morning on Discord and as Markdown in my Obsidian vault: weather, events, tasks (with their project), bills, repayments, news, unread Primary Gmail and the number of flashcards due. If Discord rejects it, it is retried on later runs, three tries in all.

**12 Settings and appearance**
Timezone, currency, city, briefing time, news topics and feeds, and a clear list of which integrations are connected. The look is warm paper, ink rules and one deep-red accent, in light, dark or following the device, remembered per device.

---

## Automations

**01 Apple Pay → Finance**
An iOS Shortcut automation runs whenever I tap a card at a terminal and posts the purchase to the app, then iOS offers a category picker as a notification (ignore it and the purchase is saved without one). Apple Pay inside apps and websites doesn't trigger automations, so a "Log payment" Shortcut on the Home Screen covers those. A purchase counts as a duplicate only if it is resent within the same minute, so two coffees in a day are both kept.

**02 Apple Health → Health**
A Shortcut sends steps, exercise minutes, active energy and weight from the Apple Watch and the smart scale each night. A second Shortcut re-sends any chosen day, and a re-send overwrites, so it is safe to repeat.

**03 Share sheet → Knowledge**
Sharing a link or file from the iPhone adds it to a queue. A background worker, in 20-minute windows of audio or video, writes the transcript, summary, key points and flashcards.

**04 Scheduler**
cron-job.org calls the app every 15 minutes and the app decides what is due: news, weekly trends, the briefing, habit reminders. GitHub Actions calls it every 2 hours as a backup.

**05 Briefing → Obsidian**
The morning briefing is committed as Markdown to a private vault repository, and Knowledge summaries are saved under `90 Anvinia/Knowledge/`, so Obsidian stays the place where knowledge lives.

**06 Weekly trends**
At the day and time I set, Gemini reads several sources and sends a short summary of AI and tech-tools trends to Discord and Obsidian.

---

## Product decisions

**01 A newspaper, not a dashboard**
I first made a bento-tile layout and a timetable look, then redesigned it as a personal newspaper. I chose it from two mock-ups because the timetable look felt too basic. A fixed headline, numbered columns and ink rules make "where do things stand today?" readable in one glance.

**02 Status first**
The front page answers "where do things stand?" before it offers any action. Detailed work happens inside each module.

**03 One timeline for money and time**
Bills, instalments and subscriptions appear in the same list as events and tasks, because a payment due on Friday is as much part of Friday as a meeting.

**04 Phone and desktop equally**
The phone gets a tab bar (Front page, Projects, Notes, Finance, Habits, More) and the desktop gets a row of section links under the nameplate. Pages declare a one-column grid on small screens, because one long figure in an implicit grid column was stretching the Front page and Finance off the side of the phone.

**05 Charts drawn by the app**
Health charts have no chart library, show 12 months and a straight trend line, and have no targets. I wanted the direction at a glance, and it keeps the page light on an iPhone.

**06 Exercise minutes, not workouts**
Shortcuts can't read workouts, so I show what the Shortcut actually sends. Unused Health fields were removed.

**07 Weekly trends instead of a newsletter list**
The unread pile was the problem, not the lack of a reading list. A short weekly summary is enough.

**08 Notes live in Anvinia, Obsidian stays the knowledge centre**
Quick jotting on the phone happens in Anvinia, and no sync is built between them. Generated summaries go under a separate folder so they never mix with the notes I check.

**09 Never invent a verdict**
When a note's source can't be fetched, the check falls back to a web search, and a claim with no quote or link is shown as "couldn't verify". Results stay in Anvinia, and the note only gets a `checked:` date, which avoids Obsidian Git conflicts while editing on the phone.

**10 Spaced flashcards**
Testing uses fixed intervals (1, 3, 7, 21, 60, 120 days) and 15 new cards a day. It is fast on the phone and needs no tuning.

**11 One AI provider**
Gemini only, with a fast model and minimal thinking, so a task fits inside the scheduler's 60-second limit.

**12 Honest about gaps**
A section without credentials says "not connected". Spotify links aren't supported, because Spotify doesn't give out its audio.

**13 Reliable delivery**
A briefing that Discord rejects is retried on later runs, three tries in all, so an outage doesn't lose the day's briefing and a broken webhook doesn't retry forever.

---

## How I worked **[check]**

I designed and built it myself, working in small steps with Claude Code and keeping a dated changelog and a decision log in the repository. The app has unit tests for the finance maths, habit streaks, flashcard scheduling, currency conversion, the Markdown and Discord renderers and the scheduler. A seed script fills it with made-up demo data, which is what the screenshots show.

## What's next **[check]**

Knowledge is now built (transcripts, summaries, note checks and flashcards), so it moves out of "planned". What comes next is open. Candidates from my own improvement list are budgets and last-month comparisons in Finance, and quick-add parsing ("Call bank tomorrow 3pm").

---

## Screenshots

`anvinia-screenshots.zip` has three folders, each with one PNG per page and theme, named `<page>-<light|dark>.png`.

| Folder | Size | Use it for |
|---|---|---|
| `desktop/` | 2880 × 1800 (1440 × 900 at 2×) | The carousel. A screen-sized view of each page. |
| `desktop-full/` | 2880 wide, full page height | Close-ups or a long-scroll image. |
| `iphone/` | 1170 × 2532 (390 × 844 at 3×) | The phone slides. The tab bar is at the bottom, as on a real phone. |

All come in light and dark, from the seeded demo data (made-up figures, London, GBP), so none of it is real personal data.

Suggested carousel order and captions (add the two briefing mockups at the end):

| # | File | Caption |
|---|---|---|
| 1 | `desktop/front-page` | Front page: the day as a newspaper |
| 2 | `desktop/finance` | Finance: spending by category, subscriptions, instalments, cards |
| 3 | `desktop/habits` | Habits: streaks and reminders |
| 4 | `desktop/health` | Health: 12-month weight and exercise trends |
| 5 | `desktop/insights` | Insights: weekly trends and today's news |
| 6 | `desktop/projects` | Projects: several open at once |
| 7 | `desktop/achievements` | Achievements: goals and counted targets |
| 8 | `desktop/notes` | Notes: plain text, pinned and searchable |
| 9 | `desktop/knowledge-source` | Knowledge: summary, key points and flashcards from a podcast |
| 10 | `desktop/knowledge-review` | Knowledge: daily flashcard review |
| 11 | `desktop/settings` | Settings: preferences, appearance, integrations |
| 12 | `iphone/front-page` | Front page on iPhone |
| 13 | `iphone/finance` | Finance on iPhone |
| 14 | `iphone/habits` | Habits on iPhone |
| 15 | `iphone/health` | Health on iPhone |
| 16 | `iphone/knowledge-review` | Flashcard review on iPhone |

**Briefing mockups** are in `briefing-mockups/` (separate from the zip), 2× PNGs in light and dark:

| File | What it shows | Caption |
|---|---|---|
| `discord-light.png`, `discord-dark.png` (1280 × ~1750) | The morning briefing as two embeds in a `#daily-briefing` channel, with the red side bar | The daily briefing on Discord |
| `obsidian-light.png`, `obsidian-dark.png` (2200 × 3318) | The same briefing as a note in an Obsidian vault, with its properties, checkboxes and table | The daily briefing in Obsidian |

They are mockups, not real screenshots of Discord or Obsidian. The content, though, is the app's real output: I ran the app's own briefing renderers on the demo data and drew Discord and Obsidian around the result. `discord-payload.json` and `obsidian-note.md` in the same folder are that raw output. The calendar event ("Design review") and the three unread emails are invented, since the demo has no calendar or Gmail connected. The Discord embed's red bar is the current accent `#9E2B25`, so these replace the older blue ones on your page.

Two things to know about the pictures:

- The Knowledge page shows "Not connected: Gemini, Obsidian vault", and Settings lists the environment variables to set, because the demo runs without API keys. That is the app's honest state, but crop or skip those slides if you'd rather not show it.
- The weight line on the Front page reads "–" because the seed has no weigh-in for today.
