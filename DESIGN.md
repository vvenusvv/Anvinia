---
name: Anvinia
description: "A personal dashboard set as a printed timetable: blue shell, black ink, ruled rows."
colors:
  signal: "#75a0b3"
  signal-ink: "#10171a"
  signal-dark: "#5f8a9d"
  ink: "#10171a"
  ink-2: "#33414a"
  ink-3: "#56656e"
  paper: "#ffffff"
  paper-2: "#eef3f5"
  hairline: "rgba(16, 23, 26, 0.16)"
  good: "#0b6b3a"
  warn: "#8a5a00"
  bad: "#b3261e"
  ink-dark: "#e9f0f3"
  ink-2-dark: "#c4d0d6"
  ink-3-dark: "#9badb6"
  paper-dark: "#0f1416"
  paper-2-dark: "#182025"
  hairline-dark: "rgba(233, 240, 243, 0.18)"
  good-dark: "#6fd49a"
  warn-dark: "#f0b84a"
  bad-dark: "#ff8a80"
typography:
  display:
    fontFamily: "Archivo, 'Helvetica Neue', Arial, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 90"
  title:
    fontFamily: "Archivo, 'Helvetica Neue', Arial, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
    fontVariation: "'wdth' 90"
  figure:
    fontFamily: "Archivo, 'Helvetica Neue', Arial, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
    fontFeature: "'tnum'"
    fontVariation: "'wdth' 90"
  body:
    fontFamily: "Archivo, 'Helvetica Neue', Arial, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    fontVariation: "'wdth' 90"
  label:
    fontFamily: "Archivo, 'Helvetica Neue', Arial, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
    fontVariation: "'wdth' 90"
rounded:
  print: "2px"
spacing:
  row-y: "6px"
  row-x: "8px"
  column-gap: "12px"
  gutter: "16px"
  section: "32px"
  target: "44px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.print}"
    padding: "0 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.signal-ink}"
  button-ghost:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.print}"
    padding: "0 16px"
    height: "44px"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.print}"
    padding: "8px 12px"
    height: "44px"
  segmented-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    height: "44px"
    padding: "0 14px"
  check:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.print}"
    size: "44px"
  check-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  dayband-today:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.signal-ink}"
    padding: "5px 8px"
  nav-shell:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.signal-ink}"
    width: "208px"
  nav-item-current:
    backgroundColor: "{colors.signal-ink}"
    textColor: "{colors.signal}"
    height: "44px"
  badge-accent:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.signal-ink}"
    rounded: "{rounded.print}"
    padding: "2px 8px"
---

# Design System: Anvinia

## Overview

**Creative North Star: "The Printed Timetable"**

The day is set like a railway timetable: a signal-blue shell carrying black ink, white paper for the content, and rules doing the work that cards and shadows do elsewhere. Every surface is a list of rows in fixed columns. Sections begin with a heavy ink rule and a plain bold title; rows inside are separated by hairlines. Nothing floats, nothing is boxed for decoration, nothing glows.

Density is high but even. Rows are 44px tall so each one is also a touch target, and figures sit in tabular numerals so columns of money and times align. The system serves one owner checking status on a phone and reviewing on a desktop, so the same rows reflow rather than swapping for a different layout.

This world replaced an earlier frosted-glass look. The build carries no blur, no gradients, no shadows, and no radius above 2px.

**Key Characteristics:**
- Signal blue shell, black ink, white paper; blue stays blue in dark mode (one step dimmer).
- Structure by rule weight: 2px ink between sections, 1px hairline between rows.
- One typeface, Archivo at 90% width, with tabular figures for every number.
- Flat. No shadows, no blur, no gradients.
- State is shown by fill and mark as well as colour: a filled box with a tick, a strikethrough, an inverted segment.
- The only motion is a 150ms ease-out settle on buttons and checks.

## Colors

Three inks on paper plus one signal colour; red and green carry meaning only.

### Primary
- **Signal Blue** (`signal`): the shell (desktop rail, mobile tab bar), the Today band, hover on every interactive row and control, text selection, and the accent badge. Always paired with **Signal Ink** (`signal-ink`), which does not change between themes. The current nav item inverts the pair: ink ground, blue text.

### Secondary
- **Done Green** (`good`, `good-dark`): income figures and the "all done" badge.
- **Owed Red** (`bad`, `bad-dark`): expense amounts in the timetable and error messages.
- **Caution Ochre** (`warn`, `warn-dark`): the warn badge only.

### Neutral
- **Timetable Ink** (`ink`, `ink-dark`): body text, section rules, control borders, focus outline, the filled state of checks and segments. In light mode it is also the primary button ground.
- **Second Ink** (`ink-2`, `ink-2-dark`): secondary row text such as notes, kinds, sources.
- **Third Ink** (`ink-3`, `ink-3-dark`): field labels, placeholders, field borders, muted and empty-state text.
- **Paper** (`paper`, `paper-dark`): the page.
- **Paper Two** (`paper-2`, `paper-2-dark`): tinted panels, the neutral badge, loading blocks.
- **Hairline** (`hairline`, `hairline-dark`): row dividers and panel borders; ink at 16% (18% in dark).

### Named Rules
**The Blue Is The Shell Rule.** Blue belongs to the shell, to Today, and to hover. It is never a text colour on paper and never a decorative fill inside content.

**The Ink On Blue Rule.** Anything set on blue uses `signal-ink`, in both themes. Secondary text inside a hovered row switches to `signal-ink` too; no grey sits on blue.

**The Dark Accent Rule.** In light mode the primary button is ink on paper. In dark mode the accent becomes blue with `signal-ink` text, because ink and paper swap but blue does not.

## Typography

**Display Font:** Archivo, variable width axis (with Helvetica Neue, Arial, system-ui)
**Body Font:** Archivo
**Label/Mono Font:** none; figures use Archivo with tabular numerals

**Character:** One grotesque set slightly condensed (font-stretch 90% on the body), the way timetable columns are. Hierarchy comes from weight, not from size jumps or a second family.

### Hierarchy
- **Display** (800, 1.5rem on phones and 1.875rem from 640px, tight tracking -0.025em): the page h1. On the dashboard it is the date. The "Anvinia" wordmark in the rail uses the same weight at 1.25rem.
- **Title** (700, 1rem): section titles above the 2px rule. When a section links to its module the title is underlined (1px, 2px on hover).
- **Figure** (700, 1rem, tabular): the value column in status rows. The clock and current temperature use the same style at 1.125rem.
- **Body** (400 to 600, 0.875rem): row text. Row titles are 500 to 600; module names in the status table are 700. Running prose is capped at 70ch.
- **Label** (600, 0.75rem, `ink-3`): field labels, secondary lines under a row title, badges. Day bands and the segmented switch sit at 0.8rem (700 and 600).

### Named Rules
**The Tabular Rule.** Every number that can sit in a column (times, money, counts, the clock) uses tabular numerals.

**The Sentence Case Rule.** No uppercase and no letter-spaced labels anywhere in the build. Labels are sentence case at weight 600.

## Layout

A fixed shell and one column of ruled sections. From 1024px the blue rail is fixed at the left (208px wide) and content sits beside it; below that the rail becomes a tab bar fixed to the bottom edge, padded for the iOS home indicator, and Settings moves under More (and keeps an icon in the Home header). Content is capped at 72rem and padded 16px, 24px from 640px, 40px from 1024px.

Sections stack with 32px between them. A two-thirds and one-third split (three columns, 32px gap) appears from 1024px; below it everything is a single column.

Rows are CSS grids with fixed leading columns so entries align down the page like timetable columns: a 3rem time column, then kind, title, amount in the timetable; module, measure, right-aligned value, note in the status table. On phones the secondary column drops under the title as a small second line instead of being removed. Rows are at least 44px tall with 6px by 8px padding and a 12px column gap.

## Elevation & Depth

None. The system is flat: no box-shadows, no blur, no layered translucency. Separation comes from rule weight (2px ink, 1px hairline) and from the blue shell meeting white paper along a straight edge. The one tonal step is Paper Two for tinted panels and loading blocks.

### Named Rules
**The Rule Weight Rule.** A 2px ink rule starts a section or a day. A 1px hairline separates rows. Nothing else divides content.

## Shapes

Square, with a 2px radius on controls, panels, badges and check boxes so corners print cleanly; nothing rounder exists. Sections have no box at all, only a top rule. The nav items, day bands and row hovers are full-bleed rectangles with no radius. Icons are Lucide outlines at 16 to 20px.

## Components

### Buttons
- **Shape:** 2px radius, 44px tall, 16px side padding, weight 600 at 0.9rem. A small variant is 36px tall at 0.8rem.
- **Primary:** accent ground (ink in light, blue in dark) with a 1px border of the same colour.
- **Hover / Active:** hover turns blue with ink text and an ink border; active turns ink with paper text. Background and colour ease out over 150ms. Disabled is 50% opacity.
- **Ghost:** paper ground, ink text, 1px ink border; same hover and active.

### Badges
- **Style:** 2px radius, 0.75rem at weight 600, 2px by 8px padding. Neutral is Paper Two with Second Ink; accent is blue with Signal Ink; good and warn are solid with paper text.
- **Use:** counts beside a section title ("2 of 5"), not decoration.

### Sections and Panels
- **Section:** no background, no border except a 2px ink top rule, 12px above a header row that is 44px tall with the title left and one action right.
- **Panel:** for stat tiles on module pages: paper or Paper Two ground, 1px hairline border, 2px radius, 12px by 16px padding. Flat.
- **Loading:** Paper Two blocks under the same 2px ink rule; they do not animate.

### Inputs / Fields
- **Style:** paper ground, 1px Third Ink border, 2px radius, 44px tall, 16px text (prevents iOS zoom). Labels sit above in Label style. Selects draw their own caret from two gradients.
- **Focus:** border turns ink and the global 2px ink outline sits flush against it.

### Navigation
- **Desktop rail:** blue, full height, 208px wide, hairline right edge. Wordmark at top, then 44px rows with an 18px icon and a 0.875rem weight 600 label. Hover darkens the blue by mixing in 12% ink. The current item is an ink block with blue text.
- **Mobile tab bar:** blue, fixed bottom, 1px ink top edge, six equal tabs (Home, Projects, Notes, Finance, Habits, More) at least 56px tall with a 20px icon over an 11px label; current tab inverts the same way. More opens a list of 56px rows (icon, label, chevron) for Achievements, Health, Insights, Knowledge and Settings, and is lit on those pages too.
- **Theme switch:** at the foot of the rail, a Segmented Switch (System, Light, Dark) drawn in the nav's own pair: ink frame, picked mode an ink block with blue text.
- **Focus:** the 2px outline is inset by 2px so it stays inside the full-bleed row. On blue it is drawn in Signal Ink in both themes; on the current item it is blue.

### Segmented Switch
A 1px ink frame holding two or more 44px links (or buttons, as in the theme switch) at 0.8rem weight 600. The current one is filled ink with paper text; the others turn blue on hover.

### Check Box
The one-tap control for habits and reminders. A 44px square (28px inside a 44px hit area for reminders) with a 2px ink border on paper. Off, it shows the habit's own emoji or nothing; on, it fills ink and shows a heavy tick, and the habit name is struck through and muted. Hovering an unchecked box turns it blue. Pressing scales it to 94%; background and transform ease out over 150ms.

### Timetable (signature)
Items are grouped by day. Each day opens with a band: 0.8rem weight 700 over a 2px ink top rule. Today's band is filled blue edge to edge. Under it, hairline-divided rows hold a tabular time column, the kind, the title, and at the right either an amount in Owed Red or a reminder check.

### Status Row (signature)
One row per measure, the whole row a link to its module: bold module name, measure, right-aligned bold tabular value, a note, and a chevron. The entire row turns blue on hover, and its note switches to Signal Ink.

## Do's and Don'ts

### Do:
- **Do** start every section with a 2px ink top rule and a 1rem bold title; divide its rows with 1px hairlines.
- **Do** keep rows and controls at least 44px tall, and put the action in the row it belongs to.
- **Do** set every time, amount and count in tabular numerals, values right-aligned.
- **Do** use blue with Signal Ink for hover on any interactive row or control, and switch any secondary text inside it to Signal Ink.
- **Do** show state by shape as well as colour: filled box with tick, strikethrough, inverted segment.
- **Do** keep the shell blue in dark mode; only ink and paper swap.
- **Do** inset the focus outline (-2px) on full-bleed rows and nav items, and draw it in Signal Ink on blue.

### Don't:
- **Don't** add shadows, blur, gradients or translucent surfaces; the build has none.
- **Don't** use a radius above 2px.
- **Don't** wrap a section in a card; a section is a rule and a title.
- **Don't** set text in blue on paper, or grey on blue.
- **Don't** add a second typeface, uppercase labels, or letter-spacing other than the tight tracking on the h1.
- **Don't** add motion beyond the 150ms ease-out on button colour and check fill.
