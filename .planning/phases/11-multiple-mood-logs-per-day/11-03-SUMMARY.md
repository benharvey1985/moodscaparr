---
phase: 11-multiple-mood-logs-per-day
plan: 03
subsystem: ui
tags: [calendar, aggregation, dialog, accessibility, node-test]

# Dependency graph
requires:
  - phase: 10
    provides: warm-journal calendar heatmap, entry detail dialog, mood tokens
provides:
  - "CalendarDayAggregate + groupEntriesByLocalDate/aggregateCalendarDay pure helpers"
  - "Aggregate heat-map cell with dominant colour, average-intensity band, count pill"
  - "DayEntriesDialog listing every log newest-first with Open → EntryDetailDialog"
  - "Day-click payload changed to (MoodEntry[], date)"
affects: [11-04, 11-05, calendar, history, dashboard]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pure day grouping/aggregation shared by cell and dialog (testable without React)"
    - "List dialog delegates row open to existing detail dialog instead of nesting"

key-files:
  created:
    - components/calendar/day-entries-dialog.tsx
    - tests/calendar-aggregate.test.ts
  modified:
    - components/calendar/calendar-data.ts
    - components/calendar/calendar-heatmap.tsx
    - app/(app)/calendar/page.tsx
    - tests/lane-c-data.test.ts

key-decisions:
  - "Deleted indexEntriesByLocalDate; grouping returns Map<string, T[]> in insertion order"
  - "Dominant category = highest frequency, tie broken by newest-first order"
  - "Day dialog sorts a copy newest-first and never mutates the group array"
  - "Dialog Open closes the day list and opens EntryDetailDialog (delete/edit unchanged)"

patterns-established:
  - "Aggregate-then-render: one aggregate per localDate drives colour, emoji, label, pill"
  - "Accessible label carries count + average intensity + dominant mood; pill is aria-hidden"

requirements-completed: [ML-04, ML-09]

# Metrics
duration: ~12 min
completed: 2026-12-05
---

# Phase 11 Plan 03: Calendar Multi-Log Days Summary

**Calendar now groups every log per local date into one aggregated cell with a count pill and opens a newest-first day list that delegates to the existing entry detail dialog**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-12-05T12:51:00Z (approx; not instrumented)
- **Completed:** 2026-12-05T13:03:12Z
- **Tasks:** 2
- **Files modified:** 6 (2 created, 4 modified)

## Accomplishments
- `groupEntriesByLocalDate` keeps all entries per day in insertion order and drops null/invalid `localDate`; `aggregateCalendarDay` returns count, 1-decimal average intensity, dominant category with newest-entry tie-break, representative entry, and newest-first entries.
- Heat-map renders one cell per day from the aggregate: dominant category + average-intensity band colour, representative mood emoji, `relative` count pill when `count > 1`, and passes the full day array to `onDayClick`.
- New `DayEntriesDialog` lists every log newest-first (emoji, mood label, `h:mm a` time, `intensity/10`, category) with 44px `Open` buttons and Separators.
- Calendar page opens the day list for non-empty days, keeps the "Log this day?" dialog for empty days, and routes `Open` into `EntryDetailDialog`.
- Accessible day labels expose count, average intensity, and dominant mood per UI-SPEC.

## Task Commits

Override in effect: **no git add/commit performed** — AGENTS.md requires user confirmation before committing.

1. **Task 1: Group and aggregate calendar days (TDD)** — uncommitted
   - RED: `npx tsx --test tests/calendar-aggregate.test.ts` → 7/7 fail (missing exports)
   - GREEN: same command after implementation → 16/16 pass with `lane-c-data`
2. **Task 2: Wire aggregate cells, count pill, day dialog** — uncommitted
   - `npm run typecheck` exit 0; scoped eslint exit 0

**Plan metadata:** none (docs committed by orchestrator/user after confirmation)

## TDD Gate Compliance

TDD gates were exercised in-process but cannot appear in git history because commits were prohibited by the override:
- RED gate: 7 tests failed before `aggregateCalendarDay`/`groupEntriesByLocalDate` existed.
- GREEN gate: all 7 (plus 9 lane-c data tests) passed after implementation.
- No REFACTOR commit/step was required after green.

## Files Created/Modified
- `components/calendar/calendar-data.ts` — replaced `indexEntriesByLocalDate` with `groupEntriesByLocalDate` + `aggregateCalendarDay` and `CalendarDayAggregate` type
- `components/calendar/calendar-heatmap.tsx` — aggregate cell colour/label/emoji, `relative` count pill, `(entries, date)` click payload
- `components/calendar/day-entries-dialog.tsx` — new per-day list dialog
- `app/(app)/calendar/page.tsx` — `selectedDay` state, new `handleDayClick`, `DayEntriesDialog` wiring, reset on month change
- `tests/calendar-aggregate.test.ts` — grouping, invalid-date exclusion, average/rounding, dominance, tie-break, stability, non-mutation
- `tests/lane-c-data.test.ts` — swapped `indexEntriesByLocalDate` test for `groupEntriesByLocalDate` multi-entry assertion

## Decisions Made
- Followed the plan's interface contract verbatim; `aggregateCalendarDay` assumes a non-empty array and callers guard with `items.length`.
- Single-entry accessible label keeps the existing shape with `1 entry.` wording inserted (plan + UI-SPEC reconciled).
- Dialog rows show the host-local time via `toLocaleTimeString` as specified.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Guard invalid `createdAt` in the day dialog**
- **Found during:** Task 2 (DayEntriesDialog)
- **Issue:** `new Date(invalid).toLocaleTimeString()` throws `RangeError`; API text reaching the dialog is a trust boundary and one malformed timestamp would blank the whole list.
- **Fix:** `formatTime` returns "Time unavailable" and sorting falls back to epoch 0 for unparsable values.
- **Files modified:** components/calendar/day-entries-dialog.tsx
- **Verification:** `npm run typecheck` exit 0; scoped eslint exit 0
- **Committed in:** not committed (override)

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Defensive only; no scope change. No architectural decisions required.

## Issues Encountered
- None blocking. Browser/manual UAT (log twice, see pill, open list → detail) was not executed in this non-interactive run; pure logic and type/lint gates are green.

## Threat Flags

None — no new endpoint, auth path, or schema surface. Dialog renders through React text nodes only; count pill is `aria-hidden` with the count in the cell label.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Calendar multi-log rendering is complete and ready for UAT in the next verification step.
- Manual check still outstanding: log two entries on one day, confirm pill + newest-first list + `Open` detail.
- No API/import files were touched by this plan.

## Self-Check: PASSED

- `components/calendar/day-entries-dialog.tsx` — FOUND
- `tests/calendar-aggregate.test.ts` — FOUND
- `indexEntriesByLocalDate` references — 0
- `npx tsx --test tests/calendar-aggregate.test.ts tests/lane-c-data.test.ts` — pass 16, fail 0
- `npm test` — 62 pass, 0 fail
- `npm run typecheck` — exit 0
- scoped `npx eslint` on all six files — exit 0
- Commits — intentionally absent (override: no git add/commit)

---
*Phase: 11-multiple-mood-logs-per-day*
*Completed: 2026-12-05*
