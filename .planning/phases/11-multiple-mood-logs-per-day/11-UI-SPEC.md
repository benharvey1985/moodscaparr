---
phase: 11
slug: multiple-mood-logs-per-day
status: approved
created: 2026-12-05
---

# Phase 11 — UI Design Contract

Inherits the warm-journal tokens, Lora/Raleway, Soft UI, and WCAG AA from Phase 10. No new palette.

## Calendar day cell

- Aggregate one cell per local day.
- Color: dominant category + average intensity band (`<=3` light, `<=7` medium, else dark).
- Content: day number, dominant mood emoji, and a count pill when `count > 1`.
- Count pill: `text-caption`, inset top-right, `bg-background/80 text-foreground ring-1 ring-border`, aria-hidden; count is in the cell's accessible label.
- Accessible label: `"<date>. <count> entries. Average intensity <n> out of 10. Dominant mood <label>. View entries."`
- Single-entry days keep the existing label shape.

## Day dialog

- Title: formatted date.
- Subtitle: `"2 entries"` or `"1 entry"`.
- List rows sorted newest first: mood emoji + label, time (`h:mm a`), intensity, category.
- Row action: `Open` → existing entry detail/wizard flow.
- Empty day: existing "Log this day?" dialog unchanged.

## Dashboard today

- If one log: existing `"<Mood> · You've logged today!"`.
- If multiple: `"<latest Mood> · 2 logs today"`.
- No new card; reuse the status row.

## Quick Log

- Remove conflict block, `Edit existing entry`, and retry-on-conflict semantics.
- After each save: success toast; stay in category view? Return to categories (existing behaviour).
- Repeated saves create new logs; no warning.

## Motion / accessibility

- Count pill does not animate.
- Day dialog traps focus and restores it (existing Dialog primitive).
- Touch targets remain ≥44px.

## Copy

| Element | Copy |
|---|---|
| Multi-log today | `2 logs today` |
| Day dialog subtitle | `2 entries` |
| Day dialog action | `Open` |
| Quick Log success | existing success toast |
