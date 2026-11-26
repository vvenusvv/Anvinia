# Knowledge module — design

Date: 2026-11-26 · Status: approved by owner 2026-11-26 (approach A) · Phase 3

## Intent

The owner learns from podcasts, YouTube, online courses, books, articles and papers, and writes notes in Obsidian. They want two things:

1. **Check my notes are correct.** Read an Obsidian note and say, claim by claim, what's right, what's wrong (and what is true instead), and, when the source is available, what important points are missing.
2. **Test me on what I learned.** Daily spaced-review flashcards, so material is still remembered a month later.

To feed both, the app also **gets or makes a transcript** of a podcast, YouTube video or online course, and **writes a summary and key points** from any source.

Success: the owner shares an Apple Podcasts or YouTube link from the phone, gets a Discord ping a few minutes later, and finds a summary in Anvinia and Obsidian. They tap Check on a note they wrote and see which lines are wrong. Each morning the briefing says "🧠 6 cards due", and the review takes under five minutes.

## Goals

- **Sources.** Add a source by pasting a link in the app, through an iOS Share-sheet Shortcut, or by pasting text or uploading a PDF or text file. Supported kinds:
  - YouTube (public videos);
  - Apple Podcasts episode links (and plain audio URLs);
  - web articles;
  - pasted text (course material, book excerpts);
  - an uploaded PDF or `.txt` / `.md` file.
- **Transcript.** YouTube and podcasts are transcribed by Gemini in the background. Text sources use their own text as the "transcript".
- **Summary and key points.** A short summary plus 5–12 numbered key points per source. Stored in Anvinia and written as Markdown to the vault.
- **Ready ping.** A Discord message when a source is ready, or when it failed and why.
- **Check my notes.**
  - The app lists the Markdown notes in the vault's `30 Knowledge/` folder (subfolders included). The owner taps a note and chooses Check.
  - The source is the note's `source:` property (frontmatter). Failing that, the first link in the note. Failing that, none.
  - **With a fetchable source**, the note is compared against the source's transcript or text. Each claim is marked ✓ correct, ✗ wrong (with the source's own words quoted), or ? not in the source. Important key points the note misses are listed.
  - **Without one** (a book, a paywalled paper, no source), each claim is checked with Gemini and Google Search. ✓ and ✗ come with a link. Claims it can't confirm are marked "couldn't verify", never guessed. There is no "missing" list in this case.
  - Results are kept in Anvinia only. The note gets one property, `checked: YYYY-MM-DD`, and nothing else changes.
- **Flashcards and spaced review.**
  - Cards are made from a source's key points and from checked notes. Wrong and missed points become cards first.
  - Review: show the front, tap to reveal, then mark Knew it or Didn't.
  - Intervals 1 → 3 → 7 → 21 → 60 days, then 120, staying at 120. "Didn't" sends a card back to 1 day.
  - The owner can edit, delete or pause any card.
  - The morning briefing gets a `🧠 N cards due` line linking to the review. It is left out when nothing is due.
- Works on phone and desktop (product principle 3). An unconnected source says so (principle 4): no Gemini key or no vault means "not connected".

## Non-goals

- Multiple-choice or typed-answer questions (owner chose flashcards).
- Writing check results into the note body. Only the `checked:` property is added.
- Spotify links (Spotify doesn't expose the audio).
- Private or unlisted YouTube videos, sources behind a login (paste the text instead), and video frames (audio and speech only).
- Speaker labels and word-level timestamps in transcripts.
- Watching the vault for new notes automatically. Checks run when the owner taps Check.
- Review statistics, streaks or charts.

## Anti-goals

- **Inventing a verdict.** A claim the app can't support with a quote or a link is shown as "couldn't verify", never ✓ or ✗.
- **Damaging a note.** The app only changes a note's frontmatter, and only if the file hasn't changed since it was read (GitHub's `sha` check). On a mismatch it skips the property and still shows the result.
- **Daily review that takes more than about 5 minutes for normal use.** New cards are capped per day (default 15) so a big batch doesn't flood one morning.
- **Breaking the 60-second scheduler tick or the briefing.**

## Constraints

- Stack as is: Next.js 15, server actions in `app/actions.ts`, Drizzle (Supabase Postgres, PGlite locally), Tailwind 4 with `DESIGN.md` tokens, zod, Vitest. **Gemini only** (existing `GEMINI_API_KEY`, REST, no SDK). No new paid services.
- Vercel: the scheduler tick stays at `maxDuration = 60`. The new knowledge worker route may use up to `maxDuration = 300` (Vercel Hobby with Fluid compute allows 300 s; the builder confirms this on the live project). Request bodies are capped at about 4.5 MB on Vercel, so PDF and text uploads are limited to 4 MB, with a clear message suggesting pasting the text for anything bigger.
- Vault access through the existing `GITHUB_TOKEN` and `OBSIDIAN_REPO` (the token already has Contents read and write). Folder for notes: `OBSIDIAN_KNOWLEDGE_FOLDER`, default `30 Knowledge`.
- Gemini free tier: YouTube input is capped at 8 hours a day, and Google Search grounding has a daily cap. Errors from these show as plain messages on the source or check.
- Repo rules (`CLAUDE.md`):
  - drizzle migration plus a rerunnable SQL file in `docs/migrations/`;
  - dated `docs/CHANGELOG.md` entry;
  - README features, status and decision log;
  - `shortcuts/README.md` gets the new Share Shortcut;
  - `npm test` and `npm run build` before pushing.
- Single user; every action goes through `guard()`; the ingest endpoint uses `INGEST_TOKEN`.

## Approaches

**Transcribing long audio and video** (the main how-question)

- **A. Gemini does everything, in the background (chosen by owner).**
  - YouTube: Gemini reads the link. Podcasts: the app streams the episode audio into the Gemini Files API.
  - A worker route transcribes one time window per run (20 minutes by default) and then calls itself for the next window. Each step is a short, resumable job.
  - No new account. The catches: transcripts can be a little loose, and asking for a YouTube window doesn't reliably cut the audio Gemini processes (a forum report says the whole audio track is still read), so long videos cost more tokens per window.
- **B. Deepgram or AssemblyAI.** More accurate, labels speakers, fast. But it needs a new account and key, at about US$0.15–0.25 per hour of audio. It stays possible later as a drop-in replacement for the transcribe step only.
- **C. GitHub Actions running Whisper.** Free, but about 15–30 minutes per hour of audio, it eats into the Actions minutes, and YouTube often blocks downloads from GitHub's servers.

**Checking a note without a source**

- **Two Gemini calls (chosen, builder's call within A).** First a call with the `google_search` tool that returns plain text plus grounding metadata (the links). Then a structured-JSON call that turns that text into verdicts, using only links that came back in the metadata.
- One call combining search and the JSON schema was rejected. Some models refuse the combination, and on others the grounding links come back empty, which would break the "always give a link" anti-goal.

**Spaced review.** Fixed steps (chosen) over SM-2 ease factors. With only two buttons there's too little signal for ease factors, and fixed steps are easy to explain and test.

**Where results live.** Results in Anvinia, with only a `checked:` property on the note (owner's choice). Writing a "Checked" block into the note was rejected because it risks Obsidian Git conflicts when the owner is editing on the phone.

## Design

### Data (new tables)

- `knowledge_sources`:
  - `id`;
  - `kind` (`youtube` | `podcast` | `audio` | `article` | `text` | `file`);
  - `url` (null for text and file);
  - `title`;
  - `status` (`queued` | `working` | `ready` | `failed`), `error`;
  - `transcript` text;
  - `summary` text;
  - `key_points` jsonb (string array);
  - `duration_s`;
  - `obsidian_path`;
  - `created_at`, `updated_at`.
- `knowledge_jobs`, the background work queue:
  - `id`;
  - `kind` (`source` | `check`), `ref_id`;
  - `step` (e.g. `fetch`, `upload`, `transcribe`, `summarise`, `cards`, `verify`);
  - `state` jsonb (Gemini file URI, next window start, partial transcript pieces);
  - `status`, `attempts`;
  - `locked_until` timestamptz (a lease, so the worker and the tick never run the same job twice);
  - `error`, `created_at`, `updated_at`.
- `note_checks`:
  - `id`;
  - `path` (the vault path), `sha` (the note version checked);
  - `source_id` (nullable, the source fetched for this note);
  - `mode` (`source` | `search`);
  - `status`;
  - `result` jsonb: `{ claims: [{ text, verdict: "correct"|"wrong"|"unsupported"|"unverified", explanation, quote?, links? }], missed: [string] }`;
  - `checked_at`.
- `cards`:
  - `id`;
  - `source_id` (nullable), `check_id` (nullable), `note_path` (nullable);
  - `front`, `back`;
  - `step` int (index into the intervals), `due_on` date (in the owner's time zone);
  - `paused` bool;
  - `last_reviewed_at`, `created_at`.

### Pipeline

1. **Add.** A source row plus a job are created. The worker is started with `waitUntil(fetch(/api/knowledge/work))`, using `CRON_SECRET`. The scheduler tick also pokes the worker whenever any job is open and unlocked, so a dropped chain resumes within 15 minutes.
2. **Fetch.**
   - YouTube: the title comes from oEmbed.
   - Apple Podcasts: the link's show id and episode id `i=` go to the iTunes Lookup API, which gives the feed URL and episode audio URL. The episode is matched by track id, or failing that by title in the feed via `rss-parser`. Duration comes from the feed or lookup.
   - Article: the app fetches the page, strips the HTML to readable text (simple in-house extraction, no library), and caps it at about 200k characters. If too little text is found, it fails with "paste the text instead".
   - File: a PDF goes to Gemini as an inline document, with "extract the text" as the transcript step. A `.txt` or `.md` file is used as is.
3. **Upload** (podcast and audio only): the audio is streamed from its URL into a Gemini Files API resumable upload, then the job waits until the file is `ACTIVE`. Files expire after 48 hours, so the pipeline re-uploads if it is resumed later than that.
4. **Transcribe**, in windows: "Transcribe verbatim from mm:ss to mm:ss. Reply `{ text, reachedEnd }`." Each window is appended to `state` and then the job moves on. It stops at `reachedEnd` or the known duration. The pieces are joined into `transcript` when done.
5. **Summarise.** One structured call over the transcript gives a title (if unknown), a summary (3–5 sentences) and 5–12 key points.
6. **Cards.** One structured call over the key points gives about one card per point (front a question, back a short answer). They are inserted with `due_on` = the first day with room under the daily new-card cap.
7. **Publish.**
   - Markdown goes to `90 Anvinia/Knowledge/<YYYY-MM-DD> <title>.md`: frontmatter (`source`, `kind`, `added`), Summary, Key points, Transcript. This folder is outside `30 Knowledge/`, so generated files never show up in the notes-to-check list.
   - Discord ping: "📚 Ready: <title>" with a link to the source page.
8. **Failures.** A step that throws is retried up to 3 times (attempts counted on the job), then the source becomes `failed` with the message shown and pinged. A Retry button restarts from the failed step.

### Note check

1. Read the note through the GitHub contents API (content and `sha`). Parse the frontmatter, then find the `source:` value or the first link.
2. If the source is a supported URL, reuse or create a `knowledge_sources` row for it (matched by normalised URL) and wait for it to be `ready`. The check job waits on the source job.
3. **Source mode.** One structured call: the note, plus the transcript or text, gives claims, verdicts, exact quotes, and missed key points. A quote that isn't found in the transcript is downgraded to `unsupported`. The check is in code, not trusted to the model.
4. **Search mode.** The two-call approach above. A ✓ or ✗ with no link from grounding metadata is downgraded to `unverified`.
5. Save the `note_checks` row. Make cards: wrong and missed points first, then up to about 8 correct claims. Re-checking a note replaces the cards from its previous check that haven't been reviewed yet.
6. Write `checked: YYYY-MM-DD` into the frontmatter (creating the frontmatter if there is none) with a `sha`-guarded PUT. A 409 or 422 conflict means the property is skipped, with a small note on the result.

### Review

- `nextStep(step, knew)`: knew → `min(step+1, last)`, didn't → 0. The intervals are `[1, 3, 7, 21, 60, 120]` days, and `due_on` = today (owner's time zone) + the interval.
- Due = `due_on <= today` and not paused. New cards beyond the daily cap are spread to later days when they are created.

### Screens (phone first; desktop the same, wider)

```
Knowledge                                [ + Add ]
┌ Review ────────────────────────────────────────┐
│ 6 cards due              [ Start review ]       │
└────────────────────────────────────────────────┘
Sources        Notes
 • Huberman — Sleep        ready · 9 key points
 • Course: SQL week 2      working… transcribing 20/58 min
 • Article: …              failed · paste the text instead [Retry]

Notes tab (30 Knowledge/)
 • Sleep basics.md         checked 26 Nov · ✓5 ✗1 ?0 ○2   [Check again]
 • Stoicism.md             not checked                    [Check]
```

- `/knowledge`: a Review card at the top, then Sources and Notes tabs. `+ Add` opens: link field, Paste text, Upload file.
- `/knowledge/source/[id]`: summary, key points, its cards, a collapsible transcript, and Retry or Delete.
- `/knowledge/note?path=…`: claims with verdict icons, quotes and links; the missed list; the cards made.
- `/knowledge/review`: one card at a time, front, tap to show back, then **Didn't** / **Knew it** (big 44px+ buttons). When finished: "Done · 6 reviewed".
- No explanatory subtitles (owner rule); theme tokens only.

### Ingest and Shortcut

- `POST /api/ingest/knowledge` with `{ url }` or `{ text, title? }`, Bearer `INGEST_TOKEN`, replies `{ id, title, status }`.
- New Shortcut recipe "Send to Anvinia Knowledge" for the Share sheet (Safari, YouTube, Apple Podcasts).

## Left to the builder

- The exact Gemini prompts and JSON schemas; transcript window length (start at 20 minutes, tune for speed).
- The HTML-to-text extraction rules for articles.
- Confirming the 300 s `maxDuration` on the live Vercel plan. If it's capped at 60, use 8-minute windows instead.
- How the app finds whether a YouTube video has finished when duration is unknown (`reachedEnd` from the model, plus a hard stop at 4 hours).
- Seed data: one ready demo source with cards, and one demo note check, so `npm run db:seed` shows every screen.
