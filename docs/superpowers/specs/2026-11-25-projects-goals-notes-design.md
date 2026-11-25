# Projects, Goals and Notes — design

Date: 2026-11-25 · Status: approved by owner 2026-11-25

## Intent

The owner wants everything in one dashboard instead of opening one app for tasks, another for goals and another for jotting ideas. Three new modules:

1. **Projects**: several projects open at once, each a checklist of tasks. Today's reminders become tasks.
2. **Achievements**: yearly and long-term goals to tick off.
3. **Notes**: quick ideas and thoughts, like Apple Notes. Not knowledge: Obsidian stays the knowledge centre and Knowledge (quizzes) stays a separate, later module.

Success: the owner adds a task, ticks a goal or jots a thought on the phone in a few taps, and sees what's due on Home and in the morning briefing without leaving Anvinia.

## Goals

- Projects with a name, optional plain-text notes and a checklist of tasks; several open at once; a project can be marked done (archived) and reopened.
- Tasks replace reminders: title, optional due date/time, done, optional project. A task without a project is a loose reminder, exactly as reminders work today.
- Dated, undone tasks keep appearing on the Home timeline and in the briefing (Discord + Obsidian Markdown), with the project name shown when they have one.
- Goals grouped by year (2026, 2027, …) plus a "Long-term" group with no year. A goal is either a plain tick, or a count toward a target (+1 / −1) that ticks itself when it reaches the target. Ticking records the date.
- Notes: plain text, first line is the title, saves as you type, pin to top, search, newest first. Lines starting with `[ ]` show as tappable checkboxes; tapping saves the line as `[x]` (and back).
- Works equally on phone and desktop (product principle 3).

## Non-goals

- Kanban stages, priorities, tags, sub-tasks, recurring tasks, task reminders pushed to Discord at their due time.
- Project deadlines.
- Linking goals to projects; linking notes to projects.
- Rich-text formatting, folders, attachments or images in notes.
- Syncing notes to or from Obsidian (a "Send to Obsidian inbox" button is a possible later step, not in this build).

## Anti-goals

- Losing or changing any existing reminder. Existing reminders must appear unchanged as loose tasks.
- Making the phone slow: no editor or drag-and-drop library; keep pages light.
- Breaking the briefing or Home timeline.

## Constraints

- Stack as is: Next.js 15 server components + server actions in `app/actions.ts`, Drizzle, Supabase Postgres (PGlite locally), Tailwind 4, components per `DESIGN.md`.
- Every DB change: a drizzle migration (`npm run db:generate`) **and** a rerunnable SQL file in `docs/migrations/` for the Supabase SQL editor. The SQL must run before the new version goes live.
- After the change: dated `docs/CHANGELOG.md` entry, `README.md` features/status + decision log, `shortcuts/README.md` checked. `npm test` and `npm run build` before pushing.
- Single user; every action goes through `guard()`.

## Approaches

**Reminders → tasks**
- *Extend the existing `reminders` table (chosen).* Add `project_id` (nullable, FK to projects, on delete cascade: deleting a project deletes its tasks, after a confirm) and a sort position. The UI calls them tasks. Home timeline, briefing and existing rows keep working with no data copy. The table keeps its internal name.
- *New `tasks` table.* Cleaner names, but a copy of live data and rewiring of agenda, briefing and Home for no visible gain. Rejected.

**Checklists in notes**
- *Type-to-tick (chosen).* A note is one plain-text body. Lines beginning `[ ]` / `[x]` render as checkboxes in the note view; tapping toggles that line and saves. Close to Markdown, so it pastes into Obsidian cleanly. No editor library.
- *Line-by-line block editor.* More Apple-Notes-like, but a custom editor, much more code and fiddly with the phone keyboard. Rejected.

**Goals shape**: tick or count (chosen) over tick-only (can't show progress on "read 24 books") and project-linked (extra setup per goal).

**Projects shape**: checklist (chosen) over Kanban stages (heavier on the phone).

## Design

### Data

- `projects`: id, name, notes (text, nullable), done (bool), done_at, created_at.
- `reminders` (+): `project_id` int null → projects.id ON DELETE CASCADE; `position` int (order within a project); `done_at` timestamptz (set when ticked, cleared on reopen). Existing rows: project_id null, done_at null.
- `goals`: id, title, year (int, null = long-term), target (int, null = plain tick), progress (int, default 0), done (bool), done_at (date), position, created_at.
- `notes`: id, body (text), pinned (bool), created_at, updated_at. Title = first non-empty line of body, derived, not stored.

### Pages and navigation

- `/projects`: open projects as cards (name, done/total, notes, task checklist, add-task field with optional due), a "No project" card for loose tasks, "+ New project". Done projects collapsed at the bottom with Reopen. Done tasks shown ticked under the open ones in each card.
- `/goals` (labelled "Achievements"): current year first, then other years, then Long-term. Each group shows "n / m done". Count goals show a bar and +1 / −1.
- `/notes`: list (pinned first, then by last edited), search box, "+ New". Tapping opens the note editor (textarea, autosave with debounce) and a view with tappable checkboxes.
- **Phone tab bar (owner's choice, option B):** Home · Projects · Notes · Finance · Habits · More. "More" opens a list of Achievements, Health, Insights, Knowledge and Settings. The desktop rail lists every module (Home, Projects, Notes, Achievements, Finance, Habits, Health, Insights, Knowledge, Settings).
- Home keeps its "New reminder" form, renamed "New task", with an optional project picker. Ticking from Home stays as today (Undo until reload).

### Briefing

Task lines get the project name, e.g. `• 10:00 Book flights (Japan trip)`. Section heading and Home labels say "Tasks" instead of "Reminders" (builder's call).

## Decisions from the builder check (my calls, owner to check)

- **What shows on Home and in the briefing:** loose tasks behave exactly as reminders do today (undated ones sit under today). Project tasks show only when they have a due date, so undated checklist items don't flood today. Tasks of a done project are hidden everywhere until the project is reopened.
- **Done project:** can be marked done with open tasks left; those tasks stay as they were and come back if the project is reopened.
- **"No project" card:** shows open loose tasks, plus those ticked in the last 7 days (uses the new `done_at`).
- **Notes screen:** one screen per note. It opens in view mode with tappable checkboxes; tapping "Edit" (or the text) switches to a textarea that autosaves. Pending autosave is flushed before a checkbox toggle, so taps never overwrite typing.
- **Count goals:** ticked only by reaching the target; −1 below the target unticks and clears the date. Plain goals are ticked by hand.
- **Edit and delete:** tasks (title, due date, project, delete), projects (rename, notes, delete with confirm; deletes its tasks), goals (title, year, target, delete), notes (delete with confirm). No undo beyond the existing Undo on tick.

## Left to the builder

- Exact component split, debounce timing, empty-state wording (follow `DESIGN.md` and `ux-writing` tone of existing pages).
- Whether reorder is up/down buttons or nothing for v1 (no drag library).
- Seed data for the three modules in `npm run db:seed`.
- Unit tests for the pure parts: note title derivation, checkbox line toggling, goal auto-tick on count, briefing line rendering with a project.
