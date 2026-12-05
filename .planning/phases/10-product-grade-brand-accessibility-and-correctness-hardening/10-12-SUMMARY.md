---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 12
subsystem: cleanup
tags: [dead-code, csv-export, seed, prisma, nextjs]

requires:
  - phase: 10-07
    provides: history export and search call sites settled
  - phase: 10-09
    provides: canonical types/mood.ts constants in place

provides:
  - "CSV export entry count via X-Entry-Count response header"
  - "Single canonical source for MOODS/ACTIVITIES/WEATHERS/SLEEP_QUALITIES"
  - "Removal of the destructive DELETE /api/seed handler"

affects: [10-13, seed, csv-export, health]

tech-stack:
  added: []
  patterns:
    - "Response header carries export metadata; client does not re-parse its own download"

key-files:
  created: []
  modified:
    - lib/api/history.ts
    - app/api/mood-entries/export/route.ts
    - components/history/csv-export.tsx
    - tests/lane-c-data.test.ts
    - app/api/seed/route.ts
    - prisma/seed.ts
  deleted:
    - src/app/api/health/route.ts
    - components/history/csv.ts
    - components/ui/mood-selector.tsx

key-decisions:
  - "Deleted the duplicate src/app health route; root app/ wins in Next resolution"
  - "Export count comes from X-Entry-Count only; missing/non-finite header falls back to 0"
  - "prisma/seed.ts imports types/mood via relative path so tsx does not need the @ alias"

patterns-established:
  - "Seed/sample data constants live only in types/mood.ts"

requirements-completed: [LEAN-01, LEAN-02, LEAN-03, LEAN-04, LEAN-05, LEAN-06]

# Metrics
duration: ~30min
completed: 2026-12-05
---

# Phase 10 Plan 12: Lean Cleanup Summary

**Removed the unserved duplicate health route, a dead fetch helper, a duplicated CSV counter, a destructive seed DELETE handler, and a duplicated mood dictionary — export counts now ride on an `X-Entry-Count` header.**

## Performance

- **Duration:** ~30 min (most of it the production build)
- **Started:** 2026-12-05T10:44:00Z
- **Completed:** 2026-12-05T11:13:48Z
- **Tasks:** 3
- **Files modified:** 6 modified, 3 deleted

## Accomplishments

- Deleted `src/app/api/health/route.ts` (byte-identical to the served `app/api/health/route.ts`) and the now-empty `src/` tree.
- Removed the unused `fetchAllEntries` helper from `lib/api/history.ts`; `searchEntries` untouched.
- `GET /api/mood-entries/export` now sets `X-Entry-Count`; the client reads the header and no longer calls `blob.text()`. Deleted `components/history/csv.ts` and its test block.
- `app/api/seed/route.ts` and `prisma/seed.ts` import `MOODS`, `ACTIVITIES`, `WEATHERS`, `SLEEP_QUALITIES` from `types/mood.ts` — no local copies.
- Deleted the unauthenticated-blast-radius `DELETE /api/seed` handler (T-10-36) and the unused `components/ui/mood-selector.tsx`.

## Task Commits

Commits intentionally skipped per parent override and AGENTS.md (user confirmation required before commit). Working-tree changes only.

## Files Created/Modified

- `lib/api/history.ts` — removed `fetchAllEntries`; kept `SearchParams`/`SearchResult`/`searchEntries`
- `app/api/mood-entries/export/route.ts` — added `X-Entry-Count`
- `components/history/csv-export.tsx` — reads `X-Entry-Count`, falls back to `0`; no `countCsvEntries`/`blob.text()`
- `tests/lane-c-data.test.ts` — dropped the CSV counter import and its test; all other tests unchanged
- `app/api/seed/route.ts` — imports shared constants, DELETE handler removed (GET + POST unchanged)
- `prisma/seed.ts` — imports shared constants via `../types/mood`
- `src/app/api/health/route.ts` — deleted (and empty `src/` tree)
- `components/history/csv.ts` — deleted
- `components/ui/mood-selector.tsx` — deleted (no importers)

## Decisions Made

- Kept `GET /api/seed` intact; the plan only mandated removing `DELETE`. GET has no current caller but is not in scope.
- Seed import path is relative in `prisma/seed.ts` per the plan (tsx must not rely on the `@/` alias); the route file uses the alias.

## Deviations from Plan

None in application code.

### Verification-environment notes (not code changes)

**1. `npx prisma validate` hangs / fails from missing env loading**
- **Found during:** plan-level verification
- **Issue:** Without `CHECKPOINT_DISABLE=1` the Prisma CLI hangs on its telemetry checkpoint in this environment; with it disabled, `prisma.config.ts` fails with `PrismaConfigEnvError: Cannot resolve environment variable: DIRECT_URL` because the config does not load `.env` automatically (pre-existing repo setup, unrelated to this plan).
- **Workaround:** ran `CHECKPOINT_DISABLE=1 DIRECT_URL=postgresql://u:p@localhost:5432/db DATABASE_URL=... npx prisma validate` → schema valid. No code change made.

**2. Seed-import grep in the plan names the `@/types/mood` alias for both files**
- **Found during:** Task 3 verification
- **Issue:** The plan action requires a relative `../types/mood` import in `prisma/seed.ts`, while the verify grep checks `from "@/types/mood"`.
- **Resolution:** Followed the action (relative import in `prisma/seed.ts`); the verify grep still passes because `app/api/seed/route.ts` uses the alias.

## Issues Encountered

- The Prisma CLI telemetry hang above; worked around without touching repo config.
- `npx tsx prisma/seed.ts` executes against the configured database, so it was not run; the relative import resolution was verified by `tsc --noEmit` and the build.

## User Setup Required

None — no external service configuration required.

## Verification

| Check | Command | Result |
|-------|---------|--------|
| Typecheck | `rm -rf .next && npm run typecheck` | PASS (exit 0) |
| Tests | `npm test` | PASS (56/56, exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Prisma schema | `CHECKPOINT_DISABLE=1 DIRECT_URL=... npx prisma validate` | PASS (exit 0) — env workaround above |
| Production build | `rm -rf .next && npm run build` | PASS (exit 0) |

Acceptance greps: `X-Entry-Count` present; `countCsvEntries`/`blob.text()` absent; `csv.ts`, `mood-selector.tsx`, `src/app/api/health` gone; no local seed constant arrays; no `DELETE` export; `MoodSelector` has no references.

Manual checks not run (need a live server/session): export CSV toast count vs file rows, and `DELETE /api/seed` returning 405.

## Self-Check: PASSED

- `src/app/api/health/route.ts` absent; `app/api/health/route.ts` present
- `lib/api/history.ts` exports `searchEntries`, no `fetchAllEntries`
- `components/history/csv.ts`, `components/ui/mood-selector.tsx` absent
- `app/api/mood-entries/export/route.ts` contains `X-Entry-Count`
- Both seed files import from `types/mood`; no local constant arrays; no `DELETE` export

## Next Phase Readiness

- LEAN-01 through LEAN-06 complete; no dead file/export or duplicated mood dictionary remains from the audit list.
- No commits made — parent/user must review and commit (AGENTS.md requires confirmation).
- STATE.md/ROADMAP.md left untouched for the orchestrator.

---
*Phase: 10-product-grade-brand-accessibility-and-correctness-hardening*
*Completed: 2026-12-05*
