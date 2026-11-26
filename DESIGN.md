---
name: Anvinia
description: "A personal dashboard set as a daily newspaper: warm paper, ink rules, a serif nameplate and one press-red accent."
colors:
  paper: "#f4efe4"
  paper-2: "#eae3d3"
  ink: "#1c1a16"
  ink-2: "#4a4539"
  ink-3: "#5b5547"
  hairline: "rgba(28, 26, 22, 0.2)"
  press: "#9e2b25"
  good: "#2f6b3f"
  warn: "#8a5a00"
  bad: "#9e2b25"
  paper-dark: "#14120e"
  paper-2-dark: "#211d17"
  ink-dark: "#eee7d8"
  ink-2-dark: "#cfc7b5"
  ink-3-dark: "#b3ab98"
  hairline-dark: "rgba(238, 231, 216, 0.2)"
  press-dark: "#f0907a"
  good-dark: "#8fcb9b"
  warn-dark: "#f0b84a"
  bad-dark: "#f0907a"
typography:
  nameplate:
    fontFamily: "Cambria, Caladea, Georgia, serif"
    fontSize: "6rem (front page, 3rem on phones) / 2.25rem elsewhere"
    fontWeight: 700
  headline:
    fontFamily: "Cambria, Caladea, Georgia, serif"
    fontSize: "2.5rem desktop, 2.25rem from 640px, 1.75rem phone"
    fontWeight: 700
    lineHeight: 1.12
  section:
    fontFamily: "Cambria, Caladea, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 700
  figure:
    fontFamily: "Cambria, Caladea, Georgia, serif"
    fontSize: "1.875rem to 3rem"
    fontWeight: 700
    fontFeature: "'tnum'"
  body:
    fontFamily: "'Public Sans', 'Helvetica Neue', Arial, system-ui, sans-serif"
    fontSize: "0.875rem to 1.125rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "'Public Sans', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
rounded:
  control: "2px"
spacing:
  gutter: "16px phone, 24px from 640px, 40px from 1024px"
  column: "32px between columns, with a hairline rule"
  section: "32px"
  target: "44px"
---

# Design System: Anvinia

## Overview

**Creative North Star: "The Daily Paper of One Life"**

Every page is a newspaper page. A serif nameplate sits above a double rule; sections open with a 2px ink rule and a numbered serif title; columns are divided by hairlines; figures are set large in the serif with tabular numerals. Paper is warm, ink is near-black, and one press-red accent marks what is current: section numbers, the open section, Today, overdue tasks and money going out.

This replaced the "Printed Timetable" look (blue shell, Archivo, 2026-11-20 to 2026-11-26) after the owner found it too basic. Two mock-ups were compared, bento tiles and a personal newspaper; the newspaper won.

**Key characteristics**
- Warm paper, ink, one red. No gradients, no blur, no shadows; radius stays at 2px on controls.
- Serif (Cambria, with Caladea as the web font) for the nameplate, headlines, section titles, day heads and big figures. Public Sans for everything you read in rows.
- Structure by rules: double rule under the nameplate, 2px ink above a section, 1px ink under a day head, hairlines between rows and between columns.
- State is shown by fill and mark as well as colour: filled check with a tick, strikethrough, underlined current section.

## Colors

- **Paper / Paper Two:** page and tinted ground (hover, neutral badge, progress track).
- **Ink, Ink Two, Ink Three:** text, secondary text, labels and muted text. Ink Three passes 4.5:1 on both papers.
- **Press red (`--press`):** section numbers, current nav link, Today's day head, overdue notes, expenses, accent badge, button hover, text selection. Never a large fill.
- **Good green:** income and the "all done" badge. **Warn ochre:** warn badge only.
- Dark mode swaps paper and ink and lightens the red (`#f0907a`) and green; the structure is the same.

Legacy token names stay so module pages keep working: `--signal`/`--signal-ink` now mean the hover ground (Paper Two) and its text (Ink); `--accent` is the primary button (Ink, with Paper text).

## Typography

- **Nameplate:** "Anvinia", serif bold, centred. Full size on the front page with the italic strapline "The daily paper of one life: money, habits, body and mind"; smaller on every other page.
- **Headline:** the front page's fixed line, `HEADLINE` in `lib/modules/frontpage.ts`. Serif bold, balanced wrap.
- **Kicker:** italic serif in press red above a headline ("The day ahead · Thursday 26 November").
- **Deck:** Public Sans, 1rem to 1.125rem, Ink Two, max 62ch. On the front page it is written by `dayDeck()` from the day's data.
- **Section title:** serif bold 1.5rem with its number in italic press red. Numbers count up per page via a CSS counter (`.sec-n`), so they follow the order of `Card`s.
- **Figures:** big serif with tabular numerals (money, steps, weight, stats).
- **Labels:** Public Sans 0.75rem bold, sentence case. No uppercase or letter-spacing anywhere.

## Layout

- **Masthead** (`components/Nav.tsx`), on every page except login: hairline, nameplate, double rule (`.rule-double`). From 1024px a centred row of section links follows (current one in red with a 2px underline) and the light/dark switch sits at the right of the nameplate.
- **Phone tab bar:** paper, fixed bottom, under a 3px double rule; six tabs (Front page, Projects, Notes, Finance, Habits, More); current tab is bold red. More lists Achievements, Health, Insights, Knowledge and Settings.
- **Content** is capped at 77.5rem, padded 16/24/40px.
- **Front page:** lead (kicker, headline, deck, with weather, clock and briefing in a side column from 1024px), then three ruled columns (Timetable, Ledger, Habits & body) that stack on phones, then an "On the desk" projects strip between ink rules, then "From the wires", then a double-ruled footer.
- **Module pages:** `PageHeader` (serif title, italic serif subtitle) then `Card` sections; `Stat` figures sit under a 1px ink rule rather than in a box.

## Components

- **Card** (`components/ui.tsx`): 2px ink top rule, numbered serif title (optionally a link), one action on the right.
- **Stat:** 1px ink rule, bold label, serif figure.
- **Buttons:** 44px tall, 2px radius. Primary is ink with paper text; hover turns press red; ghost is transparent with an ink border and Paper Two hover.
- **Fields:** paper ground, 1px Ink Three border, 16px text; labels above in bold Ink Two.
- **Segmented switch:** 1px ink frame; current segment filled ink; others Paper Two on hover.
- **Check box:** 2px ink square, filled ink with a tick when on, struck-through label; Paper Two on hover; 150ms settle.
- **Day head (`.dayband`):** italic serif over a 1px ink rule; Today in bold press red.
- **Dotted leaders (`.leader`):** label … figure, for category totals.
- **Badge:** 2px radius, 0.75rem; neutral Paper Two, accent press red with paper text.

## Do's and Don'ts

**Do**
- Start every section with a 2px ink rule and a serif title; divide rows and columns with hairlines.
- Keep rows and controls at least 44px tall.
- Set every time, amount and count in tabular numerals; big figures in the serif.
- Use press red sparingly, for what is current or owed.
- Check contrast in both themes (4.5:1 for text).

**Don't**
- Add shadows, gradients, blur or rounded cards.
- Use the serif for row text or form controls.
- Add uppercase labels or a third typeface.
- Fill large areas with red.
