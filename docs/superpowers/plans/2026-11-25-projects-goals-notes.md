# Projects, Achievements and Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add three modules (Projects with task checklists that replace reminders, Achievements with yearly and long-term goals, plain-text Notes with tappable checklists) and a phone tab bar with a "More" page.

**Architecture:** One migration adds `projects`, `goals` and `notes` tables and gives `reminders` a project link, a position and a done time. Rules that are easy to get wrong live in small pure modules with unit tests: which tasks show on Home, goal progress, note titles and checkbox lines, and search patterns. Pages are server components that call server actions in `app/actions.ts`, plus a few small client components for ticking and autosave.

**Tech Stack:** Next.js 15 App Router, TypeScript, Tailwind 4 with the `DESIGN.md` tokens, Drizzle (Supabase Postgres / PGlite), zod, Vitest, lucide-react. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-25-projects-goals-notes-design.md`

## Global Constraints

- No new dependencies (no editor, drag-and-drop or UI library).
- Every server action calls `guard()` first. Validate inputs with zod or the existing `str`/`num` helpers.
- The DB change ships as both a drizzle migration (`npm run db:generate` → `drizzle/0009_*.sql`) and a rerunnable `docs/migrations/2026-11-25-projects-goals-notes.sql` (`IF NOT EXISTS` everywhere). The SQL must be run before the version goes live.
- In the UI the internal `reminders` table is called **Tasks** everywhere: on Home, on Projects and in the briefing (`⏰ Tasks`).
- Phone tab bar, in order: **Home · Projects · Notes · Finance · Habits · More**. `/more` lists Achievements, Health, Insights, Knowledge and Settings. Desktop rail, in order: Home, Projects, Notes, Achievements, Finance, Habits, Health, Insights, Knowledge, Settings.
- The Achievements page lives at `/goals`, with the nav label "Achievements".
- No explanatory subtitles or footnotes on module pages (owner rule). Colours come from theme tokens only, so dark mode works. Touch targets are at least 44px.
- Repo rules (`CLAUDE.md`):
  - add a dated `docs/CHANGELOG.md` entry with the action to run the SQL;
  - keep the README feature table, status and decision log up to date, and check `shortcuts/README.md` (no Shortcut changes are expected);
  - run `npm test` and `npm run build` before pushing.

## Review Focus

1. **Existing reminders after the migration:** every old reminder (no project, maybe no date) shows on Home and in the briefing exactly as before. → Task 2 test `loose undated task stays visible`.
2. **Notes pasted from the iPhone with `\r\n`, an indented `  [ ] item`, or an uppercase `[X]`:** these still show as checkboxes and toggle without losing other lines or line endings. → Task 4 tests `toggles indented and CRLF lines` and `treats [X] as done`.
3. **A blank or whitespace-only note:** it is listed as "New note", not as an empty row. → Task 4 test `noteTitle falls back`.
4. **Editing a count goal's target below or above its progress:** the done state is recomputed (it ticks or unticks), so it doesn't stay stale. → Task 3 test `normalise after target edit`.
5. **Searching notes for `50%` or `a_b`:** the search matches literally and doesn't treat these as wildcards. → Task 4 test `likePattern escapes wildcards`.

---

### Task 1: Schema and migrations

**Files:**
- Modify: `lib/db/schema.ts` (new section `// ---------- Planning ----------` before `// ---------- Shared ----------`; extend `reminders`)
- Create: `drizzle/0009_*.sql` (generated), `drizzle/meta/*` (generated)
- Create: `docs/migrations/2026-11-25-projects-goals-notes.sql`

**Interfaces:**
- Produces (Drizzle tables, camelCase fields):
  - `projects`: `id` serial, `name` text not null, `notes` text null, `done` bool default false, `doneAt` timestamptz null (`done_at`), `createdAt`.
  - `reminders` adds: `projectId` int null → `projects.id` **on delete cascade** (`project_id`), `position` int not null default 0, `doneAt` timestamptz null (`done_at`).
  - `goals`: `id`, `title` text not null, `year` int null (null = long-term), `target` int null (null = plain tick), `progress` int not null default 0, `done` bool default false, `doneAt` date null (`done_at`), `position` int not null default 0, `createdAt`.
  - `notes`: `id`, `body` text not null default `''`, `pinned` bool default false, `createdAt`, `updatedAt` timestamptz not null default now (`updated_at`).
  - Declare `projects` before `reminders` in the file so the FK reference resolves.

- [ ] **Step 1: Edit `lib/db/schema.ts` as above.**
- [ ] **Step 2: Generate the migration.** Run `npm run db:generate`. Expected: a new `drizzle/0009_*.sql` with three `CREATE TABLE`s, three `ALTER TABLE "reminders" ADD COLUMN`s and one FK constraint.
- [ ] **Step 3: Write `docs/migrations/2026-11-25-projects-goals-notes.sql`.** Use the same header style as `2026-11-19-weekly-trends.sql`. Use `CREATE TABLE IF NOT EXISTS` and `ADD COLUMN IF NOT EXISTS`, and wrap the FK in `DO $$ BEGIN … EXCEPTION WHEN duplicate_object THEN NULL; END $$;`.
- [ ] **Step 4: Check that it applies.** Run `rm -rf .data/pglite && npm run db:migrate && npm run lint`. Expected: no errors.
- [ ] **Step 5: Commit** `feat(db): projects, goals, notes; reminders get project, position, done time`.

### Task 2: Tasks with projects (agenda, briefing, actions, Projects page, Home)

**Files:**
- Create: `lib/modules/projects/logic.ts`, `lib/modules/projects/queries.ts`
- Modify: `lib/modules/agenda.ts`, `lib/briefing/render-md.ts`, `lib/briefing/render-discord.ts`, `app/actions.ts` (Reminders section → "Tasks & projects"), `app/page.tsx`
- Create: `app/projects/page.tsx`, `components/TaskCheck.tsx`
- Test: `tests/projects.test.ts`, `tests/briefing.test.ts`

**Interfaces:**
- Consumes: Task 1 tables.
- Produces:
  - `taskOnAgenda(t: { projectId: number | null; projectDone: boolean | null; dueAt: Date | null }): boolean`: true for a loose task (`projectId` null); for a project task, true only when `dueAt` is set and the project isn't done.
  - `looseDoneVisible(doneAt: Date | null, now: Date): boolean`: true when `doneAt` is within the last 7 × 24 h.
  - `AgendaItem` gains `project?: string`. `agenda()` left-joins `projects` and filters with `taskOnAgenda`.
  - Renderers append ` (${project})` after the title when it's set. The section headings become `## ⏰ Tasks` and `⏰ Tasks`.
  - `getProjectsPage(): Promise<{ open: ProjectWithTasks[]; done: ProjectWithTasks[]; loose: Task[] }>` in `queries.ts`. Tasks are ordered by `done`, then `position`, then `id`. `loose` holds open loose tasks plus loose tasks for which `looseDoneVisible` is true.
  - Actions:
    - `addReminder(form)` accepts an optional `project` (an id or `""`) and sets `position` to the project's max + 1;
    - `completeReminder`/`reopenReminder` also set or clear `doneAt`;
    - `setTaskDone(id: number, done: boolean)` refreshes `/projects`;
    - `updateTask(form: id, title, due, project)`;
    - `deleteTask(id: number)`;
    - `addProject(form: name)`;
    - `updateProject(form: id, name, notes)`;
    - `setProjectDone(id: number, done: boolean)` (sets `doneAt`);
    - `deleteProject(id: number)`.
  - Factor the existing datetime-local → `Date` conversion in `addReminder` into a local `dueFromForm(form)` helper and reuse it in `updateTask`.

- [ ] **Step 1: Write failing tests** in `tests/projects.test.ts`:
  - `loose undated task stays visible`: `taskOnAgenda({projectId:null, projectDone:null, dueAt:null})` is `true`.
  - `undated project task hidden`: `{projectId:1, projectDone:false, dueAt:null}` → `false`.
  - `dated project task shown`: `{projectId:1, projectDone:false, dueAt:new Date()}` → `true`.
  - `done project hides its tasks`: `{projectId:1, projectDone:true, dueAt:new Date()}` → `false`.
  - `looseDoneVisible`: 6 days ago → `true`, 8 days ago → `false`, `null` → `false`.

  Add to `tests/briefing.test.ts`: set `reminders: [{…, project: "Japan trip"}]` on a copy of `b`. Then `renderMarkdown` contains `- [ ] Call mum (Japan trip)` and `## ⏰ Tasks`, and the Discord fields include `• Call mum (Japan trip)`. Update the existing heading assertions, if any, to `Tasks`.
- [ ] **Step 2: Run the tests and see them fail.** Run `npx vitest run tests/projects.test.ts tests/briefing.test.ts`. Expected: FAIL, because the module is missing and the strings differ.
- [ ] **Step 3: Implement `logic.ts`, then the agenda join, the renderer changes, `queries.ts` and the actions.**
- [ ] **Step 4: Build `app/projects/page.tsx`.**
  - Open projects show as `Card`s with the title `name`, a `done/total` `Badge`, the notes (when set, `whitespace-pre-wrap`), task rows with `TaskCheck`, and an add-task form (title plus an optional `datetime-local`).
  - A "No project" card shows `loose`.
  - "+ New project" is a form in the `PageHeader` action.
  - Each project's settings (rename, notes textarea, Mark done, Delete) go in a `<details>` element. Delete uses a `confirm()` that says the project's tasks will be deleted too.
  - Each task row has a `<details>` edit form (title, due, project select, Delete).
  - Done projects are listed in a collapsed `<details>` at the bottom with Reopen.
  - `TaskCheck` (client) is a checkbox button that calls `setTaskDone`. Model it on `ReminderCheck`'s error handling.
- [ ] **Step 5: Update Home (`app/page.tsx`).**
  - `KIND.reminder` becomes "Task", and the project name shows as the detail.
  - "New reminder" / "Add reminder" become "New task" / "Add task", with a `project` `<select>` ("No project" plus the open projects).
  - "no reminders due" becomes "no tasks due".
- [ ] **Step 6: Run the tests and the type check.** Run `npm test && npm run lint`. Expected: everything passes.
- [ ] **Step 7: Commit** `feat(projects): projects with task checklists; reminders become tasks`.

### Task 3: Achievements (goals)

**Files:**
- Create: `lib/modules/goals/logic.ts`, `app/goals/page.tsx`, `components/GoalControls.tsx`
- Modify: `app/actions.ts` (new "Goals" section)
- Test: `tests/goals.test.ts`

**Interfaces:**
- Produces:
  - `type GoalState = { target: number | null; progress: number; done: boolean; doneAt: string | null }`
  - `stepGoal(g: GoalState, delta: 1 | -1, today: ISODate): GoalState`: only for count goals. It clamps progress to `0..target`, then normalises.
  - `normaliseGoal(g: GoalState, today: ISODate): GoalState`: for count goals, `done = progress >= target`. `doneAt` is set to `today` when the goal becomes done, keeps its old date if it was already done, and is `null` when it isn't done. Plain goals (`target` null) are returned unchanged.
  - `groupGoals<T extends { year: number | null }>(goals: T[], currentYear: number): { label: string; year: number | null; goals: T[] }[]`, ordered as: the current year (always present, even if empty), then future years ascending, then past years descending, then "Long-term" (always present).
  - Actions:
    - `addGoal(form: title, year ("" = long-term), target ("" = plain))`;
    - `updateGoal(form: id, title, year, target)`, which normalises;
    - `toggleGoal(id: number)`, for plain goals only; it is a no-op on count goals;
    - `stepGoalAction(id: number, delta: 1 | -1)`;
    - `deleteGoal(id: number)`.
  - All of them `refresh("/goals")`.

- [ ] **Step 1: Write failing tests** in `tests/goals.test.ts`:
  - `count reaching target ticks`: `{target:3, progress:2, done:false, doneAt:null}` +1 on `2026-11-25` gives `{progress:3, done:true, doneAt:"2026-11-25"}`.
  - `minus one below target unticks`: from `{target:3, progress:3, done:true, doneAt:"2026-11-01"}`, −1 gives `{progress:2, done:false, doneAt:null}`.
  - `clamps`: +1 at the target keeps progress at 3 and `doneAt` at `"2026-11-01"`; −1 at 0 stays at 0.
  - `normalise after target edit`: `{target:2, progress:3, done:false}` becomes `done:true`; `{target:10, progress:3, done:true}` becomes `done:false, doneAt:null`.
  - `groupGoals`: years `[2025, null, 2027, 2026]` with `currentYear` 2026 give the labels `["2026", "2027", "2025", "Long-term"]`; an empty input gives `["2026", "Long-term"]`.
- [ ] **Step 2: Run the tests and see them fail.** Run `npx vitest run tests/goals.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `logic.ts` and the actions.** The current year and today come from `todayIn(settings.timezone)`.
- [ ] **Step 4: Build `app/goals/page.tsx`.**
  - One `Card` per group, titled with its label and an "n / m done" `Badge`.
  - Plain goals get a check button that calls `toggleGoal`.
  - Count goals get a progress bar (an inline div with a width percentage, `role="progressbar"` and `aria-valuenow`/`aria-valuemax`), a `progress/target` label, and −1 / +1 buttons that call `stepGoalAction`.
  - Done goals show the date they were ticked.
  - Each goal has a `<details>` edit form with Delete.
  - "+ New goal" is a form with a title, a year `<select>` (current year −1 … +5, plus "Long-term", defaulting to the current year) and an optional target number.
  - `GoalControls` is the client component for the tick and ±1 buttons, using `useTransition` and the "Not saved, try again" pattern.
- [ ] **Step 5: Run the tests and the type check.** Run `npm test && npm run lint`. Expected: everything passes.
- [ ] **Step 6: Commit** `feat(goals): Achievements with yearly and long-term goals, tick or count`.

### Task 4: Notes

**Files:**
- Create: `lib/modules/notes/text.ts`, `lib/modules/notes/queries.ts`, `app/notes/page.tsx`, `app/notes/[id]/page.tsx`, `components/NoteEditor.tsx`
- Modify: `app/actions.ts` (new "Notes" section)
- Test: `tests/notes.test.ts`

**Interfaces:**
- Produces:
  - `noteTitle(body: string): string`: the first non-empty line, trimmed and cut to 80 characters, or `"New note"`.
  - `notePreview(body: string): string`: the second non-empty line, without its checkbox marker, cut to 100 characters, or `""`.
  - `type NoteLine = { text: string; check: null | boolean }` and `parseNote(body: string): NoteLine[]`. It splits on `\r?\n`. `check` is set when a line matches `/^\s*\[( |x|X)\]\s?/`, and `text` holds the rest of the line.
  - `toggleLine(body: string, index: number): string`: swaps `[ ]` and `[x]` on that line only (`[X]` counts as done and becomes `[ ]`). It keeps the indent, the rest of the line, every other line and the original line endings. It returns `body` unchanged if the line isn't a checkbox line.
  - `likePattern(q: string): string`: escapes `\`, `%` and `_`, then wraps the result in `%…%`.
  - `listNotes(q?: string)`: pinned first, then by `updatedAt` descending. With `q`, it filters `body ILIKE likePattern(q)`.
  - Actions:
    - `createNote()`: inserts an empty note and calls `redirect('/notes/' + id)`;
    - `saveNote(id: number, body: string)`: sets `updatedAt = now()`; caps `body` at 100 000 characters (zod); doesn't refresh;
    - `setNotePinned(id: number, pinned: boolean)`;
    - `deleteNote(id: number)`: calls `redirect('/notes')`.

- [ ] **Step 1: Write failing tests** in `tests/notes.test.ts`:
  - `noteTitle`: `"\n  Groceries \nmilk"` gives `"Groceries"`. `noteTitle falls back`: `""` and `"  \n \n"` give `"New note"`.
  - `parseNote`: `"[ ] milk\n[x] bread\nplain"` gives `check` values `[false, true, null]` and `text` values `["milk", "bread", "plain"]`. `treats [X] as done`: `"[X] eggs"` gives `check: true`.
  - `toggleLine`: index 0 of `"[ ] milk\n[x] bread"` gives `"[x] milk\n[x] bread"`; index 1 gives `"[ ] milk\n[ ] bread"`; index 2 of `"a\nb\nc"` leaves it unchanged.
  - `toggles indented and CRLF lines`: index 1 of `"Shop\r\n  [ ] milk\r\nend"` gives `"Shop\r\n  [x] milk\r\nend"`.
  - `likePattern escapes wildcards`: `"50%"` gives `"%50\\%%"` and `"a_b"` gives `"%a\\_b%"`.
- [ ] **Step 2: Run the tests and see them fail.** Run `npx vitest run tests/notes.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `text.ts`, `queries.ts` and the actions.**
- [ ] **Step 4: Build `app/notes/page.tsx`.**
  - A GET search form (`?q=`), and a `PageHeader` action form with "+ New" that calls `createNote`.
  - Each row links to `/notes/[id]` and shows a 📌 for pinned notes, the title, the preview, and the edited date (relative weekday within 7 days, otherwise `d MMM`).
  - Show `Empty` when there are no notes, and "No notes match" when the search finds nothing.
- [ ] **Step 5: Build `app/notes/[id]/page.tsx` and `NoteEditor`.**
  - The server page loads the note (`notFound()` if it's missing) and renders `NoteEditor` with `id`, `body` and `pinned`.
  - `NoteEditor` (client) has two modes:
    - **View** (the default when the body isn't empty) renders `parseNote` lines. A checkbox line is a 44px button that toggles it (struck-through text when done); other lines are text.
    - **Edit** (the default for an empty note) is a full-height `textarea` that autosaves through `saveNote` 600 ms after typing stops, and on blur.
  - An "Edit" / "Done" button switches modes, and tapping a non-checkbox line also enters Edit.
  - A checkbox tap clears any pending save timer, computes `toggleLine(currentBody, i)`, sets the state and calls `saveNote` straight away, so a tap never loses typed text.
  - A header row holds Back (to `/notes`), Pin/Unpin and Delete (with `confirm()`).
  - Show "Saving…" / "Saved" / "Not saved, try again" text with `aria-live="polite"`.
- [ ] **Step 6: Run the tests and the type check.** Run `npm test && npm run lint`. Expected: everything passes.
- [ ] **Step 7: Commit** `feat(notes): plain-text notes with tappable checklists, pin and search`.

### Task 5: Navigation, the More page, seed data and docs

**Files:**
- Modify: `components/Nav.tsx`, `scripts/seed.ts`, `docs/CHANGELOG.md`, `README.md`, `PRODUCT.md` (Operating Context module list), `DESIGN.md` (the "six equal tabs" line)
- Create: `app/more/page.tsx`
- Test: `tests/nav.test.ts`

**Interfaces:**
- Consumes: the routes `/projects`, `/notes` and `/goals` from Tasks 2–4.
- Produces:
  - `MODULES` keeps the desktop order from Global Constraints, and each entry gains `tab: boolean` (true for Home, Projects, Notes, Finance, Habits).
  - `MORE_HREFS: string[]` lists the hrefs where `tab` is false.
  - `mobileTabs(): {href,label,icon}[]` returns the 5 tab modules plus `{ href: "/more", label: "More", icon: Ellipsis }`.
  - On the phone the More tab is active when the path is `/more` or starts with any of `MORE_HREFS`.
  - Use the `FolderKanban` icon for Projects, `StickyNote` for Notes and `Trophy` for Achievements.

- [ ] **Step 1: Write a failing test** in `tests/nav.test.ts`. If importing `Nav.tsx` pulls in Next client modules that break the test, move `MODULES`, `MORE_HREFS` and `mobileTabs` into `components/modules.ts` first. The test: `mobileTabs().map(t => t.label)` equals `["Home", "Projects", "Notes", "Finance", "Habits", "More"]`, and `MODULES.map(m => m.label)` equals the desktop order.
- [ ] **Step 2: Run the test and see it fail.** Run `npx vitest run tests/nav.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the Nav changes and `app/more/page.tsx`.** The More page is a list of the `MORE_HREFS` modules as 56px rows with icon, label and a chevron.
- [ ] **Step 4: Add seed data to `scripts/seed.ts`.**
  - Two projects ("Website redesign" with notes and 4 tasks, 1 of them dated; "Japan trip" with 3 tasks).
  - Keep the existing loose reminders.
  - Goals: 3 for the current year (one plain tick that's done, one count `14/24`, one plain), 1 for next year, 2 long-term.
  - Notes: 3, one of them pinned and one with a `[ ]`/`[x]` checklist.
- [ ] **Step 5: Run the full checks.** Run `rm -rf .data/pglite && npm run db:seed && npm test && npm run build`. Expected: the seed completes, all tests pass, and the build succeeds.
- [ ] **Step 6: Check it in the browser.** Run `npm run dev`. Use Playwright at a 390×844 viewport and on desktop to visit `/`, `/projects`, `/goals`, `/notes`, a note and `/more`, in light and dark mode. Check that:
  - the tab bar fits with no truncated labels;
  - ticking a task, +1 on a goal and tapping a note checkbox all persist after a reload.
- [ ] **Step 7: Update the docs.**
  - **`docs/CHANGELOG.md`:** add a dated 2026-11-25 entry in plain language listing what the owner can now do, with the action: *run `docs/migrations/2026-11-25-projects-goals-notes.sql` in the Supabase SQL editor before this version goes live*.
  - **README:**
    - add feature rows for Projects, Achievements and Notes;
    - change the Home row's "reminders" to "tasks";
    - add "Briefing: tasks (with project)";
    - add the phone tab bar and the More page;
    - add decision-log rows for: reminders became tasks in the same table; type-to-tick checklists in notes; tick-or-count goals; tab bar option B; notes kept in Anvinia, not Obsidian.
  - **`PRODUCT.md` / `DESIGN.md`:** update the module list and the tab count.
  - **`shortcuts/README.md`:** no change (no Shortcut uses reminders; confirm with `grep -i remind shortcuts/README.md`).
- [ ] **Step 8: Commit** `feat(nav): phone tab bar with More; seed and docs for projects, goals, notes`.
