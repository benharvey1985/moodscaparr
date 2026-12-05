---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 02
subsystem: api
tags: [analytics, streak, timezone, prisma, node-test]

# Dependency graph
requires:
  - phase: 08-data-integrity-and-timezone-correctness
    provides: "computeStreak(localDate-aware), dateRangeStart, profile timezone resolution"
provides:
  - "buildAnalyticsStats pure composition in lib/api/analytics.ts"
  - "Whole-history, timezone-aware streak in GET /api/analytics"
  - "tests/analytics-streak.test.ts range-vs-streak regression test"
affects: [analytics-ui, dashboard, stats]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Range-filtered rows and whole-history aggregates are queried separately, then composed in a pure function"
    - "Streak accepts StreakEntry rows directly (localDate + date), never pre-parsed Dates"

key-files:
  created:
    - tests/analytics-streak.test.ts
  modified:
    - lib/api/analytics.ts
    - app/api/analytics/route.ts

key-decisions:
  - "buildAnalyticsStats takes the streak as an argument so the function stays pure and the range/streak split is structural, not conventional"
  - "Second findMany selects only localDate and date; no unbounded field fetch for the streak path"
  - "Legacy rows without localDate are handled by computeStreak's utcDateOnly fallback instead of route-side parseDateOnly"

patterns-established:
  - "Separate query for whole-history metrics, composed with range metrics in a pure lib function"

requirements-completed: [DATA-01, DATA-04]

# Metrics
duration: ~14 min
completed: 2026-12-05
---

# Phase 10 Plan 02: Whole-History Timezone-Aware Analytics Streak Summary

**Analytics streak now derives from the user's entire history in their profile timezone, while totals/averages/best-worst stay range-scoped — locked by a 40-streak vs 7-entry regression test**

## Performance

- **Duration:** ~14 min
- **Started:** 2026-12-05T09:55:00Z (approx)
- **Completed:** 2026-12-05T10:09:35Z
- **Tasks:** 3
- **Files modified:** 3 (1 created, 2 modified)

## Accomplishments

- Extracted the inline aggregation block from the analytics route into `buildAnalyticsStats` (pure, no Prisma, no `computeStreak`), preserving every existing `AnalyticsStats` field.
- Added a second unfiltered `prisma.moodEntry.findMany` selecting only `{ localDate, date }` and fed it to `computeStreak(streakRows, timezone)`; the `"UTC"` literal is gone from the streak call.
- Added `tests/analytics-streak.test.ts` proving a 40-day streak survives a 7-entry range payload and that best/worst day selection uses the polar score.

## Task Commits

**No commits were created.** The orchestrating session overrode the plan's commit protocol per the project AGENTS.md rule that requires user confirmation before committing. All edits are left uncommitted in the working tree:

1. **Task 1: Extract buildAnalyticsStats into lib/api/analytics.ts** — uncommitted
2. **Task 2: Query unfiltered streak rows and use the profile timezone** — uncommitted
3. **Task 3: Add the analytics range-vs-streak regression test** — uncommitted

TDD RED/GREEN commits were therefore also skipped; the behaviour tests pass against the finished implementation.

## Files Created/Modified

- `lib/api/analytics.ts` — added `buildAnalyticsStats`, private `average()` and `scoreEntry()`; imports `MOODS`, `getAverageMoodScore`, `getMoodBalance`. `fetchAnalytics` untouched.
- `app/api/analytics/route.ts` — range query unchanged for `entries`; new two-column unfiltered streak query; `stats: buildAnalyticsStats({ entries, streak })`; removed inline aggregation, `average`, `scoreEntry`, `MOODS`/`parseDateOnly` imports. Response shape `{ entries, stats }` unchanged.
- `tests/analytics-streak.test.ts` — 3 `node:test` cases: 40-streak/7-entry separation, empty payload, best/worst polar selection.

## Decisions Made

- Streak passed into `buildAnalyticsStats` rather than computed inside: keeps the function pure and makes the range-vs-whole-history split impossible to regress by accident.
- Route keeps its existing `RANGES` validation, auth check, timezone fallback, and `analyticsDateFilter(rangeStart)` path (T-10-04/T-10-05 mitigations intact; both queries filter on `session.user.id`).

## Deviations from Plan

None - plan executed exactly as written. (Commit protocol skipped per explicit orchestrator override, documented above.)

## Issues Encountered

**`npm run lint` cannot complete in this environment (pre-existing, unrelated to this plan).**

- `npm run lint` (repo-wide), `npx eslint <the 3 changed files>`, and `./node_modules/.bin/eslint --no-cache <test file>` all hung with zero output and 0% CPU until killed.
- Isolation: `eslint --no-config-lookup <file>` runs instantly, so the eslint binary is healthy.
- `node -e "import('./eslint.config.mjs')"` hangs; `require('eslint-config-next/core-web-vitals')` hangs; `require('typescript-eslint')` deadlocks for at least 90s with no output. `require('typescript')` and `require('@next/eslint-plugin-next')` both load fine.
- Conclusion: `typescript-eslint@8.62.1` (transitive of `eslint-config-next@16.2.10`) deadlocks on load under Node v22.23.1. No project file is involved, and the config/deps were not touched by this plan. Sibling sessions' lint runs (`app/layout.tsx`, `lib/achievements.ts`, `lib/http.ts`) hit the same hang.
- Remediation is a dependency bump (Rule 4, architectural) — out of scope for this plan. Typecheck is clean under `strict`, and `npm test` (which exercises the changed module) passes 54/54.

`tsconfig.json` includes `.next/types`; cleared with `rm -rf .next` before typecheck as the plan's verification note instructs, avoiding stale duplicate-type `* 2.ts` false failures.

## Verification

| Command | Exit | Result |
|---------|------|--------|
| `rm -rf .next && npm run typecheck` | 0 | clean |
| Task 2 source grep (`analyticsDateFilter(rangeStart)`, `select: { localDate: true, date: true }`, `computeStreak(streakRows, timezone)`) | 0 | all three present |
| `npx tsx --test tests/analytics-streak.test.ts` | 0 | 3/3 pass |
| `npm test` | 0 | 54/54 pass |
| `npm run lint` | **blocked** | pre-existing tooling deadlock — see Issues Encountered |
| `./node_modules/.bin/eslint --no-config-lookup tests/analytics-streak.test.ts` | 0 | eslint binary healthy (file ignored w/o config, as expected) |

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- DATA-01 and DATA-04 satisfied; `/api/analytics` JSON contract unchanged, so analytics UI needs no changes.
- Changes are staged-ready but must be committed by the user after confirmation (AGENTS.md #29 reference should be included in the commit message).

---
*Phase: 10-product-grade-brand-accessibility-and-correctness-hardening*
*Completed: 2026-12-05*

## Self-Check: PASSED

- `lib/api/analytics.ts` exists and exports `buildAnalyticsStats`; no Prisma import, no `computeStreak` (grep clean).
- `app/api/analytics/route.ts` has exactly two `findMany` calls; streak uses `computeStreak(streakRows, timezone)`; `"UTC"` remains only as the invalid-profile fallback.
- `tests/analytics-streak.test.ts` exists, imports only `buildAnalyticsStats` + `node:test`/`node:assert/strict`, and passes 3/3.
- Full suite 54/54, typecheck clean.
- No commits created — intentional per the orchestrator's AGENTS.md confirmation override.
- Outstanding: `npm run lint` blocked by a pre-existing `typescript-eslint` load deadlock (documented above).
