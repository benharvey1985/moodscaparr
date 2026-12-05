---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 08
subsystem: ui
tags: [analytics, calendar, tokens, accessibility, recharts, contrast]

# Dependency graph
requires:
  - phase: 10-01
    provides: brand tokens including --mood-on-light/--mood-on-dark and chart tokens
  - phase: 10-04
    provides: shared PageShell usage contract and copy contract
  - phase: 10-07
    provides: components/page-shell.tsx (PageShell)
provides:
  - Analytics page on PageShell (6xl) with polarity-only KPI colour
  - Specific analytics empty/error copy with console-only raw errors
  - Chart token audit confirming var(--chart-N) only in trends tab
  - Calendar page on PageShell (5xl) with a single persistent MonthNavigation
  - Token-based calendar cell text for every intensity band
  - Named colour legend group
affects: [10-09, analytics, calendar]

tech-stack:
  added: []
  patterns:
    - "PageShell owns page h1 and title block; pages pass action/description"
    - "Single month control above state branches so focus survives query transitions"
    - "Error copy is friendly; real error logged via console.error in an effect"

key-files:
  created: []
  modified:
    - app/(app)/analytics/page.tsx
    - components/analytics/overview-tab.tsx
    - components/analytics/trends-tab.tsx
    - app/(app)/calendar/page.tsx
    - components/calendar/calendar-heatmap.tsx
    - components/calendar/color-legend.tsx

key-decisions:
  - "KPI icon colour defaults to text-muted-foreground; only average mood receives a polarity colour"
  - "MonthNavigation rendered once, outside loading/error/empty/data branches, gated only on profile availability"
  - "Calendar cell text token flips at intensity <= 3 (dark text) vs medium/dark bands (white text)"

patterns-established:
  - "PageShell adoption for analytics (6xl) and calendar (5xl)"
  - "console.error effect for query errors instead of rendering error.message"

requirements-completed: [DS-03, DS-07, DS-08, A11Y-05, A11Y-06, A11Y-08, UX-02, UX-03, UX-05]

# Metrics
duration: "~25 min"
completed: 2026-12-05
---

# Phase 10 Plan 08: Analytics and Calendar Token/Contrast Hardening Summary

**Analytics and calendar moved onto PageShell, charts verified token-only, calendar day text passed to mood-on tokens, and the month control now renders once and stays mounted**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-12-05 (approximate)
- **Completed:** 2026-12-05T10:47:38Z
- **Tasks:** 3/3
- **Files modified:** 6

## Accomplishments
- Analytics uses `PageShell` at `maxWidth="6xl"` with the print/refresh buttons as `action`; one h1.
- KPI colour is polarity-only: streak/count icons inherit `text-muted-foreground`, average mood uses positive/negative/muted by score.
- Empty copy is specific: "No entries in this range" and "No mood recorded in this range"; errors render "Something went wrong. Try again." and log the real error.
- `trends-tab.tsx` confirmed free of literal colours — all series/axis/grid values resolve from tokens.
- Calendar uses `PageShell` at `maxWidth="5xl"`; `MonthNavigation` renders exactly once above the loading/error/empty/data branches, and `CalendarHeatmap` no longer owns or forwards `onMonthChange`.
- Calendar cell text uses `text-mood-on-light` for intensities 1–3 and `text-mood-on-dark` for 4–10, removing `text-black`/`text-white`; emoji uses `text-caption leading-none`.
- Colour legend is a named `role="group"`.

## Task Commits

No commits were created — the executing session was explicitly instructed not to run `git add`/`git commit` (AGENTS.md requires user confirmation before commit). Changes remain in the working tree.

1. **Task 1: Migrate analytics to the shell, polarity colours, and specific copy** — uncommitted
2. **Task 2: Render MonthNavigation once and fix calendar cell contrast** — uncommitted
3. **Task 3: Label the calendar colour legend** — uncommitted

## Files Created/Modified
- `app/(app)/analytics/page.tsx` — PageShell 6xl, friendly error copy + `console.error` effect.
- `components/analytics/overview-tab.tsx` — optional KPI colour defaulting muted, polarity-only avg mood, specific empty copy.
- `components/analytics/trends-tab.tsx` — no change needed; verified all colours are token references.
- `app/(app)/calendar/page.tsx` — PageShell 5xl, one persistent MonthNavigation, friendly error copy + `console.error`, removed `onMonthChange` argument.
- `components/calendar/calendar-heatmap.tsx` — removed month nav prop/import/render, mood-on text tokens, caption-sized emoji.
- `components/calendar/color-legend.tsx` — added `role="group"` to the labelled legend container.

## Decisions Made
- KpiCard `color` prop is optional and only styles the icon; the value always uses `text-foreground`, satisfying the "streaks use text-foreground" criterion.
- MonthNavigation is gated only on profile availability (needed for the timezone/month), not on calendar data state, so it stays mounted through loading, error, and refetch.
- Calendar cell text flips at `intensity <= 3` per the plan's 4.88–5.38:1 measurement for medium/dark bands.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- None. Note: `.next` was cleared before typechecking as the plan directed, avoiding the stale duplicate `* 2.ts` false failures.

## Verification

| Check | Result |
|---|---|
| `! grep -rn "No data" components/analytics` | PASS |
| `! grep -rn "error?.message" "app/(app)/analytics/page.tsx"` | PASS |
| `grep -q "PageShell" "app/(app)/analytics/page.tsx"` | PASS |
| `<MonthNavigation` count in calendar page = 1 | PASS |
| `onMonthChange={` count in calendar page = 1, none on `<CalendarHeatmap>` | PASS |
| no `MonthNavigation` in heatmap | PASS |
| no `text-black`/`text-white` in heatmap | PASS |
| no `text-[10px]` in heatmap | PASS |
| `role="group"` in color legend | PASS |
| no `error?.message` in calendar page | PASS |
| `rm -rf .next && npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | exit 0 (57 pass, 0 fail) |

Manual light/dark + responsive + keyboard checks at 375/768/1024/1440 remain for the user/verifier.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Analytics and calendar are ready for plan 10-09 and verification.
- Outstanding: user must confirm before these changes are committed (AGENTS.md).

## Self-Check: PASSED

- All 6 modified files exist on disk.
- All acceptance criteria greps pass (see Verification table).
- No commits created by design per executor override.
