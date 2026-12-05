---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 06
subsystem: database
tags: [prisma, postgres, queryRaw, groupBy, rate-limit, performance, timezone]

# Dependency graph
requires:
  - phase: 08-data-integrity-and-timezone-correctness
    provides: "localDate-aware computeStreak and profile timezone resolution"
provides:
  - "Aggregate-based achievement inputs (one $queryRaw + one two-column streak read)"
  - "Database-side admin mood distribution via groupBy"
  - "Per-key rate-limit upsert without a table-wide DELETE"
affects: [achievements, admin-dashboard, rate-limiting]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Achievement progress is computed from a single aggregate row, not a full-history load"
    - "Admin distributions aggregate in Postgres with groupBy + _count._all"
    - "Rate limiter relies on INSERT ... ON CONFLICT expiry reset; cleanup is operational"

key-files:
  created: []
  modified:
    - lib/achievements.ts
    - app/api/admin/stats/route.ts
    - lib/rate-limit.ts

key-decisions:
  - "Achievement aggregate uses the double conversion (\"createdAt\" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone}; createdAt is timestamp(3) without time zone, so a single conversion would reinterpret UTC wall-clock as local time"
  - "Expired rate-limit rows are left for deferred cron cleanup rather than scanned/deleted on every request"

patterns-established:
  - "Per-user achievement metrics from one aggregate query; streak still from a two-column row read"

requirements-completed: [PERF-01, PERF-02, PERF-03]

# Metrics
duration: 20min
completed: 2026-12-05
---

# Phase 10 Plan 06: Read/Write Amplification Hardening Summary

**Achievement checks now read one aggregate row plus two streak columns, admin mood distribution aggregates with `groupBy`, and the rate limiter no longer issues a table-wide DELETE per request.**

## Performance

- **Duration:** ~20 min
- **Completed:** 2026-12-05T10:10:31Z
- **Tasks:** 3
- **Files modified:** 3

## Accomplishments
- Replaced the 11-column full-history `moodEntry.findMany` in `checkAndUnlockAchievements` with one `$queryRaw` aggregate (`COUNT`, `COUNT(DISTINCT ...)`, `MAX(cardinality(...))`, reflection counts, `BOOL_OR` for early/night) and a two-column `findMany` for the streak.
- Removed the table-wide per-request `DELETE FROM "ApiRateLimit"`; the existing upsert already resets expired keys.
- Replaced the admin stats full-table `MoodEntry` fetch with `groupBy({ by: ["category"], _count: { _all: true } })`, preserving the JSON contract.

## Non-UTC Parity Check
The aggregate uses `EXTRACT(HOUR FROM ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone})`.
For a fixture entry created at `2026-01-15T13:30:00Z` with profile timezone `Asia/Tokyo` (UTC+9):
- `13:30Z` → local `22:30` → hour `22`.
- `hasEarly` = `22 < 9` = **false**; `hasNight` = `22 >= 22` = **true**.
This matches the prior JS `localHour(createdAt, "Asia/Tokyo")` result (`22`). If the double conversion were wrong (single `AT TIME ZONE ${timezone}` on a `timestamp` without tz), the stored UTC wall-clock `13:30` would be treated as Tokyo local and produce hour `13` — `hasNight` would be false. `psql` is not installed in this environment, so the check was validated by timezone arithmetic rather than an executed query.

## Files Modified
- `lib/achievements.ts` - aggregate achievement inputs + two-column streak read; removed `localHour` helper
- `app/api/admin/stats/route.ts` - `groupBy` category counts for `moodDistribution`
- `lib/rate-limit.ts` - removed global expired-row DELETE, added operational-cleanup comment

## Verification
- `grep` checks for all three tasks: PASS
- `rm -rf .next && npm run typecheck`: PASS (exit 0)
- `npm test`: PASS (54/54, exit 0)
- `npm run lint`: **could not complete — environmental, not app-code**. Importing `eslint.config.mjs` (and `eslint-config-next/core-web-vitals` / `eslint-config-next/typescript` directly) blocks on filesystem I/O and never returns (240 s with ~0.6 s CPU). `./node_modules/.bin/eslint --version` returns instantly, so ESLint itself is healthy; the config module resolution stalls, likely on the Desktop/iCloud-backed working tree. Other concurrent agents hit the same stall. Scoped `eslint lib/achievements.ts app/api/admin/stats/route.ts lib/rate-limit.ts` was also blocked by the same config import.

## Decisions Made
- Double `AT TIME ZONE` conversion for correct local-hour extraction from a `timestamp` without time zone.
- Deferred global rate-limit cleanup to future cron infrastructure; documented in a code comment.

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- PERF-01/02/03 implemented with unchanged response contracts.
- No per-request full-table scan or delete remains in the three files.
- Code changes are intentionally left **uncommitted** pending user confirmation per AGENTS.md; commit messages should reference issue #29.

## Self-Check: PASSED

- `lib/achievements.ts` contains `$queryRaw`, no `localHour`, one aggregate + one two-column `findMany`.
- `app/api/admin/stats/route.ts` contains `groupBy` for category, no full-table `MoodEntry.findMany` without a date bound.
- `lib/rate-limit.ts` has no `DELETE FROM "ApiRateLimit"`.
- `rm -rf .next && npm run typecheck` → exit 0.
- `npm test` → exit 0 (54/54).

---
*Phase: 10-product-grade-brand-accessibility-and-correctness-hardening*
*Completed: 2026-12-05*
