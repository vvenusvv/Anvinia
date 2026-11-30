# active-memory handoff: Anvinia — Knowledge module (phase 3)

**Handoff #1** · 2026-11-30 · Lineage: #1 (2026-11-30): planned, built, reviewed and merged the Knowledge module to `main` (fc1ac56)

## 0. Instructions for Claude (read first)

You are continuing work from a previous chat. That chat is gone; this file is the complete context and the source of truth.

1. Read this whole file before replying.
2. Follow sections 3 (Style), 4 (Hard rules) and 5 (Corrections) in every reply, for the rest of this chat. They override your defaults.
3. Use the values in section 8 exactly. Never round, re-estimate, or "correct" them.
4. Do not suggest anything listed in section 7 (Changed / rejected) again unless the user brings it up.
5. Code word: None active. If the user types /amcodeword, start every reply with the phrase they choose (default "Yes Boss!").
6. Your first reply: at most 5 lines covering the goal, the current state, and the next step (section 11). Mention any files from section 13 that were not attached. Ask the questions in section 12 if there are any. End with "Ready to continue with <next step>?" Then wait for the user's go.

## 1. Mission
- **Goal:** Phase 3 of Anvinia, the Knowledge module: generate quizzes, verify knowledge, obtain/generate transcripts from podcast/YouTube/online course, generate knowledge points/summary from any kind of source.
- **Done looks like:** owner shares an Apple Podcasts or YouTube link from the phone, gets a Discord ping a few minutes later, finds a summary in Anvinia and Obsidian; taps Check on a note and sees which lines are wrong; each morning the briefing says "🧠 6 cards due" and review takes under five minutes.
- **Why it matters / context:** owner learns from podcasts, YouTube, courses, books, articles, papers and writes notes in Obsidian; wants both "checking my own notes are correct, and tests me on what I learned".

## 2. About the user (as relevant to this work)
- Single owner of Anvinia (anvinia.vercel.app, private, single user); repo `vvenusvv/Anvinia`.
- Uses the app on iPhone (installed PWA) and desktop about equally.
- Writes notes in Obsidian (vault synced via a private GitHub repo `obsidian-vault`, Obsidian Git plugin); listens to podcasts in Apple Podcasts.
- Talks in outcomes; hands most "how" choices to Claude but picks between options when offered.

## 3. Style & communication
- **Language:** English.
- **Tone:** plain, direct, no jargon; owner-facing docs in plain language.
- **Reply length:** short; one question at a time during design.
- **Formatting:** short sections, bullets, small tables; emojis only where the app uses them (🧠, 📚).
- **Working style:** show a plan and ask clarifying questions before coding; offer 2–3 options with a recommendation; build via subagent-driven development with a review per task when executing plans.
- **Avoid:** explanatory subtitles/footnotes on module pages; coding before the plan is agreed.

## 4. Hard rules (word for word)
1. "Always show a plan and ask clarifying questions before coding." (user preference)
2. "Keep README.md updated with setup, deploy steps, and a short decision log." (user preference)
3. "After every change, add a dated entry at the top of `docs/CHANGELOG.md` in plain language (what the owner can now do, or what was fixed, plus any action they must take), and keep `README.md` (features and status) and `shortcuts/README.md` in step with the code." (CLAUDE.md)
4. "Database changes need both a drizzle migration (`npm run db:generate`) and a rerunnable SQL file in `docs/migrations/` that the owner runs in the Supabase SQL editor." (CLAUDE.md)
5. "Run `npm test` and `npm run build` before pushing." (CLAUDE.md)
6. Develop on branch `ccr-13e94085-ccrvtf`; push to `main` only when the owner says so (owner said so for the plan, the merge, and this handoff).
7. No explanatory subtitles or footnotes on module pages (owner rule, from earlier phases).

## 5. Corrections log
| # | Claude did | The user wanted |
|---|---|---|
| 1 | None in this chat — no corrections were made by the owner. | — |

## 6. Decisions
| Decision | Why |
|---|---|
| Notes written in Obsidian; app checks notes in `30 Knowledge/` | owner's call |
| Check against the source when fetchable (note's `source:` property, else first link), otherwise Gemini + Google Search | owner: notes also come from books/papers/articles without transcripts |
| Results kept in Anvinia only, plus a `checked: YYYY-MM-DD` property on the note | owner's call ("Anvinia only, plus the checked property") |
| Testing = spaced review | owner's call |
| Question format = flashcards (reveal, Knew it / Didn't) | owner's call |
| Podcasts from Apple Podcasts | owner's call |
| Approach A: Gemini does transcription in the background (no new service) | owner's call |
| Execution: subagent-driven | owner's call ("subageny-driven") |
| Merge to `main` (fast-forward) | owner's call |
| Fixed review intervals, 15 new cards/day | Claude's proposal, accepted with the design |
| Generated summaries saved to `90 Anvinia/Knowledge/` | keeps them out of the notes-to-check list |
| Two-call search check (grounded search, then structured JSON) | grounding links can come back empty when combined with a schema |

## 7. Changed / rejected
- ❌ Multiple-choice and typed-answer questions (owner chose flashcards).
- ❌ "Only when you ask" testing (owner chose spaced review).
- ❌ Writing a "Checked" block into the note body (Obsidian Git conflict risk).
- ❌ Approach B: Deepgram / AssemblyAI (new account, ~US$0.15–0.25 per audio hour) — possible later as a drop-in for the transcribe step only.
- ❌ Approach C: GitHub Actions + Whisper (slow, eats Actions minutes, YouTube blocks GitHub IPs).
- ❌ Spotify links (Spotify doesn't expose audio).
- `cards` table → `flashcards` (name already used by credit cards).
- Discord blue `#75A0B3` → press red `#9E2B25` (`PRESS_RED` in `lib/brand.ts`) after the newspaper redesign merged to main.
- PDF kind `pdf` → `file`.
- Vault file name `<added> <title>.md` → `<added> <title> (<id>).md`.
- Lease 280 s → 320 s; attempts now counted at claim time.

## 8. Data & facts (exact)
| Item | Value |
|---|---|
| Review intervals | 1, 3, 7, 21, 60, 120 days (stays 120); "Didn't" → back in 1 day |
| New cards per day | 15 |
| Transcript window | 20 min (`WINDOW_S = 1200`); hard stop 4 h (14400 s) |
| Worker route | `/api/knowledge/work`, `maxDuration = 300`, Bearer `CRON_SECRET` |
| Scheduler tick | `/api/cron/tick`, `maxDuration = 60`, only pokes the worker |
| Gemini timeout in a step | ≤ 240 s; model `gemini-flash-lite-latest` (env `GEMINI_MODEL`) |
| Job lease | 320 s; max 3 attempts per step; killed 3× → "Stopped responding (timed out)" |
| Upload limit | 4 MB (PDF, .txt, .md); message "File is over 4 MB — paste the text instead" |
| Quote minimum (verdict proof) | ≥ 4 words AND ≥ 20 normalised characters |
| Gemini processing wait cap | 30 min from upload; re-upload after 47 h |
| Share endpoint | `POST /api/ingest/knowledge`, Bearer `INGEST_TOKEN`, body `{ url }` or `{ text, title? }` → `{ id, title, status }` |
| Notes folder env | `OBSIDIAN_KNOWLEDGE_FOLDER`, default `30 Knowledge` |
| Generated files | `90 Anvinia/Knowledge/<YYYY-MM-DD> <title> (<id>).md` |
| Briefing line | `🧠 N cards due` (`🧠 1 card due`), link `${APP_URL}/knowledge/review`, hidden at 0 |
| Pings | `📚 Ready: <title>`; `📚 Couldn't process <title>` (error in description) |
| Free-tier limits | YouTube 8 h/day; Google Search grounding has a daily cap |
| Merge commit on main | `fc1ac56` (fast-forward from `c5e0483`) |
| Tests | 239 passing, 29 files |

## 9. People, terms & names
- **People:** the owner (only user).
- **Terms & nicknames:** "phase 3" = Knowledge module; "R1–R13" = rulings made during the build; "approach A" = Gemini background transcription.
- **Names in use:** tables `knowledge_sources`, `knowledge_jobs`, `note_checks`, `flashcards`; code in `lib/modules/knowledge/` (`jobs.ts`, `steps.ts`, `source-steps.ts`, `check-steps.ts`, `check-logic.ts`, `parse.ts`, `prompts.ts`, `render.ts`, `review.ts`, `cards.ts`, `queries.ts`), `lib/integrations/{gemini,gemini-files,apple-podcasts,youtube,github}.ts`, `lib/app-url.ts`; pages `/knowledge`, `/knowledge/source/[id]`, `/knowledge/note?path=…`, `/knowledge/review`.

## 10. Work state
| Item | Status | Version / location | Notes |
|---|---|---|---|
| Design | final | `docs/superpowers/specs/2026-11-26-knowledge-design.md` | approved |
| Plan | final | `docs/superpowers/plans/2026-11-26-knowledge.md` | 10 tasks, all done |
| Knowledge module code | merged | `main` @ `fc1ac56` | tested with mocked Gemini/GitHub/Apple only |
| DB migration | written, NOT confirmed run | `docs/migrations/2026-11-26-knowledge.sql`, `drizzle/0010_medical_mimic.sql` | only migration; additive; rerunnable |
| Docs | done | CHANGELOG 2026-11-30, README, SETUP §11, PRODUCT.md, shortcuts §3 | |
| Share Shortcut | documented, not built | `shortcuts/README.md` §3 | owner builds on iPhone |
| Build log + screenshots | kept outside repo | session scratchpad (may be gone) | not needed to continue |

## 11. Next steps
1. **Next action:** confirm the owner ran `docs/migrations/2026-11-26-knowledge.sql` in the Supabase SQL editor (Knowledge pages error until then; briefing/scheduler unaffected).
2. Owner checks Vercel allows 300 s functions (Project → Settings → Functions); if not, shorten transcript windows (8-minute windows was the planned fallback).
3. Owner builds the Share Shortcut (§3) and tries one real YouTube link and one real Apple Podcasts link; check transcripts continue past 20 minutes on a long YouTube video and token use is sane.
4. Watch for the flaky test (2 failures once, right after the merge; 19 later runs passed; names not captured).

## 12. Open questions ⚠️
- Does Vercel allow 300 s functions on this project? (yes → nothing; no → 8-minute windows)
- Does Gemini's YouTube clipping (`videoMetadata` offsets) actually limit audio tokens? A forum report says it may not.
- Does `appleSlug` get the episode slug from real Apple share links (needed only for episodes outside the show's newest 200)?
- Which 2 tests failed once after the merge? Unknown.

## 13. Re-attach checklist
- Nothing to attach. Everything is in the repo (`vvenusvv/Anvinia`, `main`).

---
<sub>Audit: 13/13 sections · 7 rules · 0 corrections · 18 data points · secrets removed: none found · generated by active-memory</sub>
