---
phase: 11-multiple-mood-logs-per-day
plan: 02
subsystem: api
tags: [prisma, next-api-route, import, zod, postgres]

# Dependency graph
requires:
  - phase: 10-product-grade-hardening
    provides: one-entry-per-day POST guard, import same-day conflict matrix, advisory-lock transactions
provides:
  - Unconditional POST /api/mood-entries create (201 per log, no lock/409/existingId)
  - Id-only import conflict matrix (same-day creates allowed)
  - PUT /api/mood-entries/[id] accepts a localDate already used by another log
  - GET /api/mood-entries same-day ordering by createdAt desc
affects: [11-03 calendar aggregation, 11-04 dashboard latest-log, 11-05 wizard/quick-log UI]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Import integrity driven only by id ownership/content, never by localDate"

key-files:
  created: []
  modified:
    - app/api/mood-entries/route.ts
    - app/api/mood-entries/[id]/route.ts
    - lib/api/import-plan.ts
    - app/api/user/import/route.ts
    - tests/import-duplicate.test.ts

key-decisions:
  - "POST creates unconditionally after auth/validation; no advisory lock because no uniqueness remains"
  - "Import conflicts only on id ownership or changed content for an existing id"
  - "PUT keeps advisory lock and ownership 404 but drops the duplicate-day 409"

patterns-established:
  - "Same-day rows are legal; createdAt is the per-log ordering key"

requirements-completed: [ML-01, ML-07]

# Metrics
duration: 13min
completed: 2026-12-05
---

# Phase 11 Plan 02: API Accepts Multiple Logs Per Day Summary

**Create, edit, and import now accept repeated logs on the same local day, with conflicts limited to import id ownership/content.**

## Performance

- **Duration:** ~13 min
- **Started:** ~2026-12-05T12:50:00Z (approximate; not captured at spawn)
- **Completed:** 2026-12-05T13:02:53Z
- **Tasks:** 2/2
- **Files modified:** 5

## Accomplishments
- `POST /api/mood-entries` inserts unconditionally and returns 201 with the new row; no transaction, advisory lock, `findFirst` by `localDate`, 409, or `existingId` remains.
- Import decision matrix no longer takes `existingSameDay`; same-day creates are allowed and only another owner or changed content yields `conflict`.
- Import route no longer queries by `localDate`; it keeps the advisory lock, rate limit, counters, and achievement refresh.
- PUT no longer blocks moving an entry onto a day that already has logs; ownership 404, merged-schema 400, lock, and achievement refresh retained.
- GET orders by `date desc, createdAt desc` so the latest same-day log is first.

## Task Commits

**No commits made — user override.** `AGENTS.md` requires user confirmation before committing bug fixes; the spawning session instructed no `git add`/`git commit`. All changes are in the working tree.

1. **Task 1: Import matrix accepts same-day creates** — uncommitted
2. **Task 2: Create always inserts; PUT stops blocking a day that already has logs** — uncommitted

TDD note: tests were updated first. `npx tsx --test` passes before implementation because tsx strips types; the RED gate was `tsc --noEmit` failing on the removed `existingSameDay` parameter (4 TS2345 errors), which went green after the matrix change.

## Files Created/Modified
- `app/api/mood-entries/route.ts` — direct `prisma.moodEntry.create`, GET same-day ordering
- `app/api/mood-entries/[id]/route.ts` — removed duplicate-day lookup/409, removed unused `utcDateOnly` import
- `lib/api/import-plan.ts` — params/body reduced to id-only conflicts, doc comment updated
- `app/api/user/import/route.ts` — removed `sameIdCoversDay` and same-day `findFirst`
- `tests/import-duplicate.test.ts` — dropped `existingSameDay` args and two same-day-conflict tests; added `import creates a second entry for a day that already has logs`

## Decisions Made
- Kept the advisory lock in import (chunk atomicity, T-11-08) and PUT (ownership/update atomicity), removed only from POST where no invariant remains.
- Left UI 409 handlers untouched (`components/wizard/wizard-page.tsx`, `components/quick-log.tsx`, `lib/api/mood-entries.ts` `existingId`) — now unreachable, out of this plan's file scope and likely cleaned by 11-05.

## Deviations from Plan

None - plan executed exactly as written.

## Verification (scoped)

| Check | Command | Exit | Result |
|---|---|---|---|
| Import matrix tests | `npx tsx --test tests/import-duplicate.test.ts` | 0 | 7 pass, 0 fail |
| Typecheck | `npx tsc --noEmit` | 0 | clean (0 bytes output) |
| POST lock gate | `grep -c 'pg_advisory_xact_lock' app/api/mood-entries/route.ts` | — | 0 |
| POST existingId gate | `grep -c 'existingId' app/api/mood-entries/route.ts` | — | 0 |
| GET createdAt ordering | `grep -c 'createdAt: "desc"' app/api/mood-entries/route.ts` | — | 1 |
| PUT conflict gate | `grep -c 'conflict' "app/api/mood-entries/[id]/route.ts"` | — | 0 |
| Repo-wide stale param | `rg existingSameDay` (excl. generated dirs) | — | none |

Note: an intermediate typecheck run failed on `components/calendar/*` and `tests/lane-c-data.test.ts` while a concurrent executor edited calendar files (mtimes 13:01–13:02). Those files are outside this plan; a later run was fully clean.

## Threat Mitigations Confirmed
- T-11-05: `auth.api.getSession` + 401 kept in GET/POST/PUT/DELETE; PUT still returns 404 for another owner.
- T-11-06: `createMoodEntrySchema` / `updateMoodEntrySchema` parsing kept; `moodEntryWriteData` remains the sole write mapper.
- T-11-07: `decideImportAction` still conflicts on other-owner or changed-content ids.
- T-11-08: import limiter (120/min) and import advisory lock unchanged.
- T-11-09: 409 `existingId` payload removed from both routes.

## Issues Encountered
- Repo path in the spawn prompt (`~/Desktop/CodeProjects/Moodscaparr`) does not exist; work was done in the actual repo (`~/Desktop/Desktop - Ben’s Mac mini/CodeProjects/Moodscaparr`, the session working directory).
- No `.planning/STATE.md` updates made: STATE.md still shows Phase 10, and the orchestrator owns state/ROADMAP sync.

## User Setup Required
None.

## Next Phase Readiness
- API layer accepts multiple same-day logs; 11-03 (calendar aggregation) and 11-04 (dashboard latest log) can build on `createdAt` ordering.
- Blocker: none. Reminder: changes are uncommitted pending user confirmation per `AGENTS.md`.

---
*Phase: 11-multiple-mood-logs-per-day*
*Completed: 2026-12-05*

## Self-Check: PASSED

- All 5 modified files exist on disk.
- `npx tsx --test tests/import-duplicate.test.ts` exit 0 (7 pass).
- `npx tsc --noEmit` exit 0.
- No commits by design (user override).
