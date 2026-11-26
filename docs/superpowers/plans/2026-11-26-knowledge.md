# Knowledge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Knowledge module:
- sources (YouTube, Apple Podcasts, audio, articles, pasted text, PDF or text files) are transcribed and summarised into key points;
- Obsidian notes in `30 Knowledge/` are checked claim by claim, against their source or against Google Search;
- everything feeds daily spaced-review flashcards.

**Architecture:**
- Long work runs as resumable jobs in a `knowledge_jobs` table, each holding a lease. `/api/knowledge/work` (`maxDuration = 300`) runs one step, saves its state and starts itself again with `waitUntil`. The 15-minute scheduler tick restarts any chain that dropped.
- Rules that are easy to get wrong are small, pure, unit-tested modules: URL kinds, Apple ids, HTML to text, frontmatter, quote matching, verdict downgrades, review steps and the daily cap, job transitions.
- Gemini is called over REST through the existing `generateJson`, extended to accept file parts and tools.

**Tech Stack:** Next.js 15 App Router, TypeScript, Tailwind 4 with the `DESIGN.md` tokens, Drizzle (Supabase Postgres / PGlite), zod, Vitest, rss-parser, `@vercel/functions` (`waitUntil`), lucide-react. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-26-knowledge-design.md`

## Global Constraints

- No new dependencies. Gemini only, via REST (`GEMINI_API_KEY`, `GEMINI_MODEL`, default `gemini-flash-lite-latest`). No transcription service.
- `/api/cron/tick` stays `maxDuration = 60` and only *pokes* the worker. It never runs a knowledge step itself.
- `/api/knowledge/work`: `maxDuration = 300`, Bearer `CRON_SECRET`. The Gemini timeout inside a step is at most 240 s.
- The Share endpoint is `POST /api/ingest/knowledge`, Bearer `INGEST_TOKEN`.
- Vault: existing `GITHUB_TOKEN`, `OBSIDIAN_REPO`, `OBSIDIAN_BRANCH`. Notes folder `OBSIDIAN_KNOWLEDGE_FOLDER`, default `30 Knowledge`. Generated files go in `90 Anvinia/Knowledge/<YYYY-MM-DD> <title>.md`.
- The only change to a note is the frontmatter property `checked: YYYY-MM-DD`, written with a `sha`-guarded PUT. On a conflict (409 or 422) it is skipped, never retried blind.
- Review intervals `[1, 3, 7, 21, 60, 120]` days. "Didn't" goes to step 0. Daily new-card cap `15`. Dates are in the owner's time zone (`settings.timezone`).
- Verdicts: `correct` | `wrong` | `unsupported` (source mode, not in the source) | `unverified` (search mode, no link). A `correct` or `wrong` verdict without a matching quote (source mode) or a grounding link (search mode) is downgraded in code.
- Upload limit 4 MB (PDF, `.txt`, `.md`). Bigger files get the message "File is over 4 MB — paste the text instead".
- Transcript window 20 minutes (`WINDOW_S = 1200`). Hard stop at 4 hours. Up to 3 attempts per step, then `failed`.
- Briefing line `🧠 N cards due`, linking to `${APP_URL}/knowledge/review`. Left out when N = 0. Ready ping `📚 Ready: <title>`; failure ping `📚 Couldn't process <title>: <error>`.
- Every server action calls `guard()` first. No explanatory subtitles on pages. Theme tokens only. Touch targets at least 44px.
- Repo rules (`CLAUDE.md`):
  - `npm run db:generate` (gives `drizzle/0010_*.sql`) plus a rerunnable `docs/migrations/2026-11-26-knowledge.sql`;
  - a dated `docs/CHANGELOG.md` entry with the actions to take;
  - README features, status and decision log;
  - `shortcuts/README.md` §3;
  - `npm test` and `npm run build` before pushing.

## Review Focus

1. **Apple Podcasts link variants.** Regional paths (`/gb/podcast/…`), extra query params, or a show link without `?i=`. Expected: the episode resolves, or a show link fails with "Share an episode, not the show". → Task 2 tests `parses regional episode links` and `show link without episode`.
2. **Notes from the iPhone.** These may have CRLF line endings, no frontmatter, `source: "https://…"` in quotes, or `source:` as a YAML list. Expected: the source is still found; `checked:` is added or replaced without touching the body or line endings. → Task 2 tests `frontmatter CRLF and quotes`, `adds frontmatter when missing`, `replaces existing checked`.
3. **A worker killed mid-step** (timeout or deploy) leaves a job leased. Expected: after the lease expires it resumes from the saved window, without repeating an already-saved transcript window. → Task 4 test `expired lease resumes from saved window`.
4. **Model quotes that differ only in whitespace, curly quotes or case.** Expected: still a match. A truly absent quote is downgraded to `unsupported`. → Task 3 tests `quote match ignores quotes and spacing` and `absent quote downgrades`.
5. **Double tap on Knew it, and review just after local midnight.** Expected: one advance per card per day, with `due_on` computed in the owner's time zone. → Task 6 test `second review same day is ignored`, and Task 6 test `due date uses owner timezone`.

---

### Task 1: Schema and migrations

**Files:**
- Modify: `lib/db/schema.ts` (new section `// ---------- Knowledge ----------` before `// ---------- Shared ----------`)
- Create: `drizzle/0010_*.sql`, `drizzle/meta/*` (generated), `docs/migrations/2026-11-26-knowledge.sql`

**Interfaces:**
- Produces (camelCase fields; text unions are checked in zod, not with DB enums):
  - `knowledgeSources`: `id` serial, `kind` text, `url` text null, `title` text not null default `''`, `status` text not null default `'queued'`, `error` text null, `transcript` text null, `summary` text null, `keyPoints` jsonb `string[]` null, `durationS` int null, `obsidianPath` text null, `createdAt`, `updatedAt`. Unique index on `url` (nulls allowed).
  - `knowledgeJobs`: `id`, `kind` text, `refId` int, `step` text, `state` jsonb default `{}`, `status` text default `'queued'`, `attempts` int default 0, `lockedUntil` timestamptz null, `error` text null, `createdAt`, `updatedAt`. Index on `(status, lockedUntil)`.
  - `noteChecks`: `id`, `path` text, `sha` text, `sourceId` int null → `knowledgeSources.id` on delete set null, `mode` text null, `status` text default `'queued'`, `result` jsonb null, `checkedAt` timestamptz null, `createdAt`.
  - `cards`: `id`, `sourceId` int null → sources (cascade), `checkId` int null → noteChecks (cascade), `notePath` text null, `front` text, `back` text, `step` int default 0, `dueOn` date not null, `paused` bool default false, `lastReviewedOn` date null, `createdAt`. Index on `dueOn`.

- [ ] **Step 1: Add the tables to `lib/db/schema.ts`.**
- [ ] **Step 2: Run `npm run db:generate`.** Expected: `drizzle/0010_*.sql` with 4 `CREATE TABLE`s and the FKs and indexes.
- [ ] **Step 3: Write `docs/migrations/2026-11-26-knowledge.sql`.** Use the header style of `2026-11-25-projects-goals-notes.sql`, `IF NOT EXISTS` throughout, and FKs inside `DO $$ … EXCEPTION WHEN duplicate_object THEN NULL; END $$;`.
- [ ] **Step 4: Run `rm -rf .data/pglite && npm run db:migrate && npm run lint`.** Expected: no errors.
- [ ] **Step 5: Commit** `feat(db): knowledge sources, jobs, note checks, cards`.

### Task 2: Pure parsing — URLs, Apple ids, HTML text, frontmatter

**Files:**
- Create: `lib/modules/knowledge/parse.ts`
- Test: `tests/knowledge-parse.test.ts`

**Interfaces:**
- Produces:
  - `type SourceKind = "youtube" | "podcast" | "audio" | "article"`
  - `classifyUrl(url: string): { kind: SourceKind; normalised: string } | { error: string }`. The normalised URL drops `utm_*`, `si`, the fragment and a trailing `/`. YouTube `youtu.be/ID`, `watch?v=ID`, `shorts/ID` and `live/ID` all become `https://www.youtube.com/watch?v=ID`. `open.spotify.com` returns `{ error: "Spotify doesn't share audio — share from Apple Podcasts or YouTube" }`. `.mp3`, `.m4a` and `.wav` paths are `audio`.
  - `appleIds(url: string): { showId: string; episodeId: string } | { error: string }`. The show id is the `id(\d+)` path segment; the episode id is the `i` query param.
  - `htmlToText(html: string): { title: string; text: string }`. Drops `script`, `style`, `nav`, `header`, `footer` and `aside`. Keeps `<title>` (or failing that `og:title`), decodes entities, collapses whitespace, keeps paragraph breaks, caps at 200 000 chars.
  - `readFrontmatter(md: string): { props: Record<string, string | string[]>; body: string; eol: "\n" | "\r\n" }`
  - `noteSource(md: string): string | null`. The `source` property (first entry if it's a list, quotes stripped), else the first `http(s)` link in the body (Markdown link or bare), else null.
  - `setCheckedProp(md: string, date: string): string`. Replaces or adds `checked: <date>`, creates the frontmatter block if there is none, and keeps the original line endings and body byte for byte.

- [ ] **Step 1: Write the failing tests:**
  - `classifies youtube variants`: four forms → same normalised URL.
  - `rejects spotify`.
  - `parses regional episode links`: `https://podcasts.apple.com/gb/podcast/some-show/id1234567890?i=1000654321&utm_source=x` → `{ showId: "1234567890", episodeId: "1000654321" }`.
  - `show link without episode`: → `{ error: "Share an episode, not the show" }`.
  - `htmlToText keeps paragraphs and drops nav`.
  - `frontmatter CRLF and quotes`: `---\r\nsource: "https://a.b/c"\r\n---\r\nbody` → `noteSource` is `https://a.b/c`.
  - `source as yaml list`.
  - `falls back to first link`.
  - `adds frontmatter when missing`: `setCheckedProp("hello\n", "2026-11-26") === "---\nchecked: 2026-11-26\n---\nhello\n"`.
  - `replaces existing checked`: only that line changes.
- [ ] **Step 2: Run `npx vitest run tests/knowledge-parse.test.ts`.** Expected: FAIL (module missing).
- [ ] **Step 3: Implement `parse.ts`.** A minimal line-based frontmatter reader (`key: value`, plus `- item` lists); no YAML library.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(knowledge): url, podcast id, html and frontmatter parsing`.

### Task 3: Pure check rules — quotes, verdict downgrades, cards from checks

**Files:**
- Create: `lib/modules/knowledge/check-logic.ts`
- Test: `tests/knowledge-check.test.ts`

**Interfaces:**
- Produces:
  - `type Verdict = "correct" | "wrong" | "unsupported" | "unverified"`
  - `type Claim = { text: string; verdict: Verdict; explanation: string; quote?: string; links?: { title: string; url: string }[] }`
  - `type CheckResult = { claims: Claim[]; missed: string[] }`
  - `normaliseForMatch(s: string): string`: lower case; curly quotes and dashes made straight; all whitespace collapsed to one space.
  - `quoteInSource(quote: string, source: string): boolean`
  - `applySourceRules(r: CheckResult, transcript: string): CheckResult`: `correct` or `wrong` without a quote found in the transcript becomes `unsupported`, with the quote removed.
  - `applySearchRules(r: CheckResult, groundedUrls: Set<string>): CheckResult`: drops links not in `groundedUrls`; `correct` or `wrong` left with no links becomes `unverified`; `missed` is forced to `[]`.
  - Card text is written by the model (Task 5). `Claim` gains `card?: { front: string; back: string }`, and `missed` becomes `{ point: string; card?: { front: string; back: string } }[]`.
  - `cardsFromCheck(r: CheckResult, maxCorrect = 8): { front: string; back: string; priority: 0 | 1 }[]`: chooses which cards to keep and in what order. Entries without a `card` are skipped.
    - Priority 0: `wrong` claims and `missed` points.
    - Priority 1: up to `maxCorrect` `correct` claims.
    - `unsupported` and `unverified` claims get no card.
    - Priority 0 cards come first, in input order.

- [ ] **Step 1: Write the failing tests:**
  - `quote match ignores quotes and spacing`: `quoteInSource("It’s  the  BEST", "it's the best part")` is true.
  - `absent quote downgrades`: a `wrong` claim with a fabricated quote becomes `unsupported`, with no quote.
  - `search rules drop ungrounded links`: a `correct` claim whose only link isn't grounded becomes `unverified`.
  - `search mode has no missed list`.
  - `cardsFromCheck orders wrong and missed first and caps correct at 8`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(knowledge): verdict rules and card selection`.

### Task 4: Job runner — leases, steps, retries, worker route, tick poke

**Files:**
- Create: `lib/modules/knowledge/jobs.ts` (pure transition plus DB helpers), `app/api/knowledge/work/route.ts`
- Modify: `lib/scheduler.ts` (poke), `middleware.ts` if `/api/knowledge/*` needs excluding from the sign-in check the way `/api/cron/*` is
- Test: `tests/knowledge-jobs.test.ts`

**Interfaces:**
- Consumes: the Task 1 `knowledgeJobs` table.
- Produces:
  - `type StepOutcome = { next: string | null; state?: Record<string, unknown> } | { wait: true }`. `next: null` means done. `wait` means "not ready, try again later": it doesn't count as an attempt, and the job gets the lease back in 30 s.
  - `type StepFn = (job: Job) => Promise<StepOutcome>`
  - `advance(job: Job, outcome: StepOutcome | { error: string }, now: Date): Partial<Job>` (pure):
    - next → `step = next`, `attempts = 0`, state merged, `lockedUntil = null`;
    - done → `status = "done"`;
    - error → `attempts + 1`; at 3 → `status = "failed"`, `error` set; otherwise `lockedUntil = now + 60 s`.
  - `claimJob(now: Date): Promise<Job | null>`: one `UPDATE … SET locked_until = now + 280 s, status = 'working' WHERE id = (SELECT id FROM knowledge_jobs WHERE status IN ('queued','working') AND (locked_until IS NULL OR locked_until < now) ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`.
  - `runOne(steps: Record<string, Record<string, StepFn>>, now?: Date): Promise<{ ran: number | null; more: boolean }>`. The first map key is the job kind, the second the step name.
  - `enqueue(kind: "source" | "check", refId: number, step: string): Promise<void>`, followed by `kickWorker()`.
  - `kickWorker(): void`: `waitUntil(fetch(`${APP_URL}/api/knowledge/work`, { method: "POST", headers: Bearer CRON_SECRET }))`. Does nothing without `APP_URL`.
  - Route: `POST` checks `CRON_SECRET`, calls `runOne(STEPS)` and, if `more`, calls `kickWorker()`, then replies with the result. `export const maxDuration = 300`.
  - The tick (`lib/scheduler.ts`) sets `log.knowledge = "poked"` and calls `kickWorker()` when an open, unleased job exists (one `SELECT 1 … LIMIT 1`).

- [ ] **Step 1: Write the failing tests** (on `advance`, pure):
  - `next step resets attempts`;
  - `third error fails the job`;
  - `wait does not count an attempt`;
  - `expired lease resumes from saved window`: a job in `transcribe` with `state.nextStart = 1200` and `state.pieces` of length 1 is passed to a fake `StepFn` that records the `nextStart` it saw (1200), and the result appends exactly one piece.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement `jobs.ts`, the route and the tick poke.**
- [ ] **Step 4: Run `npx vitest run tests/knowledge-jobs.test.ts tests/scheduler.test.ts`.** Expected: PASS (the scheduler test still passes, with `kickWorker` mocked).
- [ ] **Step 5: Commit** `feat(knowledge): resumable job runner and worker route`.

### Task 5: Gemini and outside services

**Files:**
- Modify: `lib/integrations/gemini.ts`. Change `generateJson(system, prompt, schema)` into `generateJson(system, parts: Part[] | string, schema, opts?: { timeoutS?: number })`, keeping the current callers working. Add `generateGrounded`.
- Create: `lib/integrations/gemini-files.ts`, `lib/integrations/apple-podcasts.ts`, `lib/integrations/youtube.ts`, `lib/modules/knowledge/prompts.ts`
- Modify: `lib/integrations/github.ts` (add read and list; `upsertFile` gains an optional `sha` and returns a conflict instead of refetching when it's given)
- Test: `tests/gemini.test.ts` (extend), `tests/knowledge-integrations.test.ts`

**Interfaces:**
- Produces:
  - `type Part = { text: string } | { fileData: { fileUri: string; mimeType?: string } } | { inlineData: { mimeType: string; data: string } }`
  - `generateGrounded(system: string, prompt: string, opts?): Promise<{ text: string; urls: { title: string; url: string }[] }>`: the `tools: [{ google_search: {} }]` call, no schema. URLs are read from `groundingMetadata.groundingChunks[].web`.
  - `uploadFromUrl(url: string, mimeType: string): Promise<{ uri: string; name: string }>`: a resumable upload to `https://generativelanguage.googleapis.com/upload/v1beta/files`, streaming the response body (`duplex: "half"`), with `Content-Length` from the source's `content-length` header (if the source doesn't send one, the step downloads into memory, up to 300 MB).
  - `fileState(name: string): Promise<"PROCESSING" | "ACTIVE" | "FAILED">`
  - `lookupEpisode(showId: string, episodeId: string): Promise<{ title: string; show: string; audioUrl: string; durationS: number | null }>`. This calls `https://itunes.apple.com/lookup?id=<showId>&entity=podcastEpisode&limit=200` and matches `trackId`. If no track id matches, it fetches `feedUrl` with `rss-parser` and matches the episode by title. If it still can't find one, the error is "Episode not found in the show's feed".
  - `youtubeTitle(url: string): Promise<string>` via `https://www.youtube.com/oembed?format=json&url=…`
  - `readFile(path: string): Promise<{ content: string; sha: string }>`, `listMarkdown(folder: string): Promise<{ path: string; sha: string }[]>` (a recursive git tree call: `GET /repos/:repo/git/trees/:branch?recursive=1`, filtered to `folder/**.md`), and `upsertFile(path, content, message, sha?)` returning `"ok" | "conflict"`.
  - In `prompts.ts`, constants and zod schemas for `TRANSCRIBE` (`{ text, reachedEnd }`), `SUMMARISE` (`{ title, summary, keyPoints: string[] }`, 5–12 points), `CARDS` (`{ cards: { front, back }[] }`), `CHECK_SOURCE` (a `CheckResult` with optional `card` per claim and missed point), and `CHECK_STRUCTURE`, which turns grounded text plus a numbered URL list into a `CheckResult` whose links refer to the URL list by index.

- [ ] **Step 1: Write the failing tests** (with `fetch` mocked by `vi.stubGlobal`):
  - `generateJson sends file parts`;
  - `generateGrounded returns grounding urls`;
  - `lookupEpisode matches trackId`;
  - `lookupEpisode falls back to feed title`;
  - `listMarkdown filters folder and extension`;
  - `upsertFile returns conflict on 409`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npx vitest run tests/gemini.test.ts tests/knowledge-integrations.test.ts`.** Expected: PASS, and the existing news and trends Gemini tests still pass.
- [ ] **Step 5: Commit** `feat(knowledge): gemini files, grounding, apple podcasts, youtube, vault read`.

### Task 6: Review logic, card queries and the briefing line

**Files:**
- Create: `lib/modules/knowledge/review.ts` (pure), `lib/modules/knowledge/cards.ts` (DB)
- Modify: `lib/briefing/types.ts`, `lib/briefing/compose.ts`, `lib/briefing/render-md.ts`, `lib/briefing/render-discord.ts`
- Test: `tests/knowledge-review.test.ts`, `tests/briefing.test.ts`

**Interfaces:**
- Produces:
  - `INTERVALS = [1, 3, 7, 21, 60, 120]`, `NEW_PER_DAY = 15`
  - `nextStep(step: number, knew: boolean): number`
  - `review(card: { step: number; lastReviewedOn: string | null }, knew: boolean, today: string): { step: number; dueOn: string; lastReviewedOn: string } | null`. Returns null when `lastReviewedOn === today`.
  - `firstDueDates(count: number, newDueByDay: Map<string, number>, today: string): string[]`: fills `today` up to `NEW_PER_DAY` (counting cards already scheduled with `step = 0` on each day), then the next days.
  - `insertCards(rows: { front; back; sourceId?; checkId?; notePath? }[]): Promise<void>` (uses `firstDueDates`), `dueCards(today): Promise<Card[]>`, `countDue(today): Promise<number>`, `reviewCard(id: number, knew: boolean): Promise<void>` (today from `todayIn(settings.timezone)`), `updateCard`, `deleteCard`, `setPaused`.
  - `Briefing` gains `cardsDue: number`. Markdown gets `🧠 ${n} cards due` (one card: `🧠 1 card due`) with the link, placed before News, and nothing when it's 0. Discord gets the same text as a line in the main embed.

- [ ] **Step 1: Write the failing tests:**
  - `knew climbs the ladder and stays at 120`;
  - `didn't resets to 1 day`;
  - `second review same day is ignored`;
  - `due date uses owner timezone`: `todayIn("Asia/Hong_Kong", new Date("2026-11-26T16:30:00Z"))` gives `2026-11-27`, and a review then gives `dueOn` `2026-11-28` for step 0 → knew;
  - `firstDueDates spreads 40 new cards as 15/15/10`, with today already holding 5 new cards giving 10/15/15;
  - in `tests/briefing.test.ts`, `cards due line shown only when due`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npx vitest run tests/knowledge-review.test.ts tests/briefing.test.ts`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(knowledge): spaced review rules, cards and briefing line`.

### Task 7: Source pipeline steps and publishing

**Files:**
- Create: `lib/modules/knowledge/source-steps.ts`, `lib/modules/knowledge/render.ts`, `lib/modules/knowledge/steps.ts` (the `STEPS` map consumed by the route)
- Test: `tests/knowledge-source.test.ts`

**Interfaces:**
- Consumes: Tasks 2, 4, 5, 6.
- Produces:
  - `createSource(input: { url: string } | { text: string; title?: string } | { file: { name: string; type: string; base64: string } }): Promise<{ id: number; title: string; status: string } | { error: string }>`. For a URL it uses `classifyUrl`, and an already-known normalised URL returns the existing row (a failed one is re-queued). Text under 200 characters is refused with "Too short to summarise". A file over 4 MB is refused with the Global Constraints message. It enqueues `("source", id, "fetch")`.
  - The source steps, in order: `fetch`, then `upload` (podcast and audio only), then `transcribe`, then `summarise`, then `cards`, then `publish`, each a `StepFn`.
    - `fetch` fills `title`, `durationS` and the audio URL in state. Articles and text go straight to `summarise`, with `transcript` set to the text. A PDF goes to `transcribe` with an `inlineData` part and the prompt "extract the full text", in one window.
    - `upload` returns `{ wait: true }` while the file is `PROCESSING`. It re-uploads if `state.uploadedAt` is more than 47 hours ago.
    - `transcribe` runs one window per call, `[nextStart, nextStart + WINDOW_S)`, and appends `{ start, text }` to `state.pieces` only if `start` isn't already there. It stops when `reachedEnd` is set, or `nextStart >= durationS`, or `nextStart >= 14400`, then joins the pieces into `transcript`.
    - `publish` writes `renderSourceMd(source)` to the vault (skipped with a note in `error` if `OBSIDIAN_REPO` isn't set), sets `status = "ready"` and sends the ready ping. When the job runner marks a job failed, the source row is set to `failed` and the failure ping is sent (a hook in `steps.ts`).
  - `renderSourceMd(s): string`: frontmatter (`source`, `kind`, `added`), `# <title>`, `## Summary`, `## Key points` (numbered), `## Transcript`.
  - `sourcePath(title: string, added: string): string`: `90 Anvinia/Knowledge/<added> <title>.md`. Characters not allowed in file names (`/\:*?"<>|#^[]`) are removed, and the title is capped at 80 characters.

- [ ] **Step 1: Write the failing tests** (Gemini and fetch mocked):
  - `transcribe walks windows to reachedEnd`;
  - `transcribe stops at duration`;
  - `same url returns existing source`;
  - `renderSourceMd layout`;
  - `sourcePath strips unsafe characters`;
  - `article with too little text fails with paste hint`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(knowledge): source pipeline from link to summary, cards and vault`.

### Task 8: Note check pipeline

**Files:**
- Create: `lib/modules/knowledge/check-steps.ts`; modify `lib/modules/knowledge/steps.ts`
- Test: `tests/knowledge-check-steps.test.ts`

**Interfaces:**
- Consumes: Tasks 2, 3, 4, 5, 6, 7.
- Produces:
  - `startCheck(path: string): Promise<{ id: number }>`: inserts a `noteChecks` row and enqueues `("check", id, "read")`.
  - The check steps:
    - `read`: `readFile` saves the content and `sha` in state, then `noteSource`. If it's a supported URL, `createSource({ url })` sets `sourceId`, goes to `waitSource` and uses `mode = "source"`; otherwise it goes to `verify` with `mode = "search"`.
    - `waitSource`: `{ wait: true }` until the source is `ready`. If the source `failed`, it switches to `mode = "search"` with a note in the result's explanation.
    - `verify`: source mode calls `CHECK_SOURCE` and then `applySourceRules`; search mode calls `generateGrounded` and then `CHECK_STRUCTURE` and `applySearchRules`.
    - `cards`: deletes earlier unreviewed cards for the same `notePath` (`lastReviewedOn IS NULL`), then `insertCards(cardsFromCheck(...))`.
    - `mark`: `upsertFile(path, setCheckedProp(content, today), "Anvinia: checked note", sha)`. On `"conflict"` it saves `result.markSkipped = true`. Then `status = "done"` and `checkedAt` are set.

- [ ] **Step 1: Write the failing tests:**
  - `note with youtube source waits then checks against transcript`;
  - `note without source uses search mode`;
  - `failed source falls back to search`;
  - `recheck replaces unreviewed cards only`;
  - `conflict on mark keeps result`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(knowledge): check obsidian notes against source or search`.

### Task 9: Pages, actions and Share endpoint

**Files:**
- Modify: `app/knowledge/page.tsx`, `app/actions.ts` (new section `// ---------- Knowledge ----------`), `next.config.ts` (`experimental.serverActions.bodySizeLimit: "5mb"`)
- Create: `app/knowledge/source/[id]/page.tsx`, `app/knowledge/note/page.tsx`, `app/knowledge/review/page.tsx`, `components/knowledge/AddSource.tsx`, `components/knowledge/ReviewCard.tsx`, `components/knowledge/StatusPill.tsx`, `lib/modules/knowledge/queries.ts`, `app/api/ingest/knowledge/route.ts`
- Test: `tests/knowledge-ingest.test.ts`

**Interfaces:**
- Consumes: Tasks 6, 7, 8.
- Produces:
  - Actions:
    - `addKnowledgeSource(form: url | text + title | file)`;
    - `retrySource(id)`: re-queues from the failed step;
    - `deleteSource(id)`;
    - `checkNote(path)`;
    - `reviewCardAction(id, knew)`;
    - `editCard(form)`;
    - `removeCard(id)`;
    - `pauseCard(id, paused)`.
  - `getKnowledgePage(): Promise<{ due: number; sources: SourceRow[]; notes: { path: string; title: string; lastCheck: { checkedAt; counts: Record<Verdict | "missed", number> } | null }[]; notConnected: string[] }>`. Notes come from `listMarkdown(OBSIDIAN_KNOWLEDGE_FOLDER)`, joined to the latest `noteChecks` row per path. `notConnected` lists `Gemini` / `Obsidian vault` when their keys are missing.
  - Screens as in the spec's sketch:
    - `/knowledge` has Sources and Notes tabs, chosen with `?tab=notes`.
    - Working sources show progress, e.g. "transcribing 20/58 min" from `state.nextStart` and `durationS`.
    - The pages refresh while anything is working (a `router.refresh()` every 10 s, only while working).
    - `/knowledge/review` shows one card at a time with a tap to reveal, then the **Didn't** / **Knew it** buttons, and ends with "Done · N reviewed". When nothing is due it shows "Nothing due".
  - `POST /api/ingest/knowledge`: body `{ url } | { text, title? }`, `checkBearer(req, "INGEST_TOKEN", json)`, then `createSource` and the reply `{ id, title, status }`, or 400 `{ error }`.

- [ ] **Step 1: Write the failing tests:**
  - `ingest rejects without token`;
  - `ingest accepts url and returns status`;
  - `ingest returns 400 with spotify message`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement the endpoint, the actions, the queries and the pages.**
- [ ] **Step 4: Run `npm test && npm run lint`.** Expected: PASS.
- [ ] **Step 5: Check by hand.** `npm run dev`, with the PGlite seed from Task 10 or a pasted text source with Gemini mocked off. Look at `/knowledge`, a source page and the review flow at 390px and on desktop, in light and dark mode.
- [ ] **Step 6: Commit** `feat(knowledge): knowledge pages, review flow and share endpoint`.

### Task 10: Seed, docs and final check

**Files:**
- Modify: `scripts/seed.ts`, `README.md`, `docs/CHANGELOG.md`, `shortcuts/README.md` (new §3 "Share to Anvinia Knowledge"), `docs/SETUP.md` (env `OBSIDIAN_KNOWLEDGE_FOLDER`, worker route note), `PRODUCT.md` (Built list)

- [ ] **Step 1: Seed.** One `ready` demo source (made-up podcast, summary, 8 key points, short transcript), 12 cards with 6 due today, and one finished note check on `30 Knowledge/Sleep basics.md` (✓5 ✗1 ○2). Run `rm -rf .data/pglite && npm run db:seed`. Expected: no errors, and `/knowledge` shows all three.
- [ ] **Step 2: Shortcut recipe §3.** Share sheet input: URLs and text. Action: "Get Contents of URL" with a POST to `/api/ingest/knowledge`, `Authorization: Bearer INGEST_TOKEN`, JSON `{ "url": Shortcut Input }`. Then "Show Notification" with `title`. Add a terminal test with `curl`.
- [ ] **Step 3: README.**
  - Knowledge row in the features table (replacing "Coming soon").
  - **Next:** line updated.
  - Gemini row in the stack table: add transcripts, summaries, note checks and cards.
  - The decision log rows dated 2026-11-26 were added with this plan. Only change them if the build departed from them.
- [ ] **Step 4: CHANGELOG entry at the top, dated the day it ships** (replacing the 2026-11-26 "planned" entry if it's still the same day). In plain language: what the owner can now do. *Actions:*
  1. run `docs/migrations/2026-11-26-knowledge.sql` in the Supabase SQL editor before this version goes live;
  2. check that the Vercel project allows 300 s functions (Settings → Functions), and if not, tell me so the transcript windows can be shortened;
  3. build the Share Shortcut (§3);
  4. put your notes in `30 Knowledge/`, with a `source:` property where you have a link.
- [ ] **Step 5: Run `npm test && npm run build`.** Expected: all tests pass and the build succeeds.
- [ ] **Step 6: Commit** `docs: knowledge module setup, shortcut, changelog`.
