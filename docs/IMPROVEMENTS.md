# Suggested improvements

Recorded 2026-11-16, after the timetable redesign of the dashboard. Based on the code and local screenshots with demo data, not on the live deployment or real data. Each list is ordered by expected effect on daily use. Items marked ✅ are done.

## Features

1. ✅ ~~Undo for a completed reminder.~~ **Done 2026-11-17.** Ticking one is instant and permanent, and a mis-tap on a phone loses it. A short "Undo" after the tick fixes the one irreversible action on the dashboard.
2. ✅ ~~Overdue marking.~~ **Done 2026-11-17.** Overdue reminders are moved under Today (`lib/modules/agenda.ts`) and look identical to ones due today. Show them as overdue with their original date.
3. **Whether the numbers are good or bad.** "Spent this month" has no reference point. Add a monthly budget or last month's figure, so the status line can say "12% under last month".
4. **Richer Health and Insights status lines.** Health shows one sleep reading; a 7-day average with the change against last week (already computed in `app/health/page.tsx`) says more. Insights shows a count; the daily highlight sentence would be more useful.
5. **Edit and delete reminders.** They can only be added and completed. A wrong date means completing and re-adding.
6. **Act on bills from the timetable.** Subscription and instalment rows are inert. Link each to its Finance entry, or allow marking it paid.
7. ✅ ~~Briefing status.~~ **Done 2026-11-17.** Nothing on the dashboard says whether today's briefing was sent or failed.

## UX

1. ✅ ~~A "nothing left today" state.~~ **Done 2026-11-17.** When all habits are done and no reminders remain, say so plainly at the top.
2. **Month range on phone.** With 30 days selected, the habit checks fall several screens below the timetable. Put habits above the timetable on phone, or collapse later weeks.
3. ✅ ~~Failed actions are silent.~~ **Done 2026-11-17.** If a habit toggle or reminder tick fails on the server, the check just reverts. Show a one-line error with a retry.
4. **Keyboard shortcuts on desktop.** For example `n` to focus the new-reminder field, and `g` then a letter to jump between modules.
5. **Quick-add parsing.** Typing "Call bank tomorrow 3pm" into one field is faster than a title plus a date picker.
6. **Weather retry.** "Weather unavailable" stays until the page is reloaded.

## UI

1. **Column headings on the timetable** (Time, Kind, Item, Amount). The most recognisable device of a printed timetable, and it helps screen readers.
2. **Section titles don't outrank their rows.** "Status" and "Timetable" are the same size and weight as the figures beneath them. Make them larger or set them as a reversed black bar.
3. **Empty right third on desktop.** At 1440px the status notes end about two-thirds across. Cap the table width or use the space for a small trend per row.
4. **Module pages only inherited colours.** Finance, Habits and Health still use the old card-and-tile layouts with emoji (🔥, 🏆, ⏰). They need their own pass to match the timetable structure.
5. ✅ ~~Dark-mode yellow.~~ **Done 2026-11-17.** The full yellow rail is bright at night on a desktop. A dimmer yellow for dark mode is a one-token change in `app/globals.css`.
6. ✅ ~~App icon and manifest.~~ **Done 2026-11-17.** `public/icon.svg` and the PWA manifest still belong to the old look.

## Size

Features 1 and 2 and UX 1 are small. The Finance, Habits and Health redesign (UI 4) is the largest piece.

## Not yet verified

A physical phone, a screen reader, 200% zoom, the calendar-error state live, and an automated contrast scan of the finished build.
