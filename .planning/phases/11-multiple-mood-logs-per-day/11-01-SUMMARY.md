---
phase: 11-multiple-mood-logs-per-day
plan: 01
subsystem: database
tags: [postgres, prisma, index, deployment, docker]

# Dependency graph
requires:
  - phase: 10-product-grade-brand-accessibility-and-correctness-hardening
    provides: partial unique index MoodEntry_userId_localDate_key applied by entrypoint.sh
provides:
  - Idempotent DROP of the legacy one-entry-per-day partial unique index on every deploy
  - Non-unique MoodEntry_userId_localDate_idx for day grouping
  - Backfill report for both index states and duplicates-as-allowed copy
  - Deployment/config docs describing the drop step
  - Disposable-Postgres proof that two same-day rows insert
affects: [11-02, 11-03, 11-04, 11-05]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Index removal after prisma db push: static idempotent SQL file, exit 1 on failure"
    - "Deploy owns index drop; backfill only reports status"

key-files:
  created:
    - prisma/sql/moodentry-localdate-index-remove.sql
  modified:
    - entrypoint.sh
    - prisma/schema.prisma
    - scripts/backfill-local-dates.ts
    - docs/DEPLOYMENT.md
    - docs/CONFIGURATION.md
  deleted:
    - prisma/sql/moodentry-localdate-unique.sql

key-decisions:
  - "Delete the old apply SQL instead of keeping both paths — a stale file invites re-application of the removed invariant"
  - "Backfill prints 'Legacy unique index present' and 'Day index present' in one query via IN (...)"
  - "Prisma 7.8 removed `db push --skip-generate`; plain `db push` used for the disposable proof"

requirements-completed: [ML-02]

# Metrics
duration: ~12 min
completed: 2026-12-05
---

# Phase 11 Plan 01: Remove one-entry-per-day DB invariant Summary

**Idempotent deploy-time DROP of `MoodEntry_userId_localDate_key`, replaced by non-unique `MoodEntry_userId_localDate_idx`, proven on disposable Postgres with two same-day rows (count = 2).**

## Performance

- **Duration:** ~12 min
- **Completed:** 2026-12-05T13:03:26Z
- **Tasks:** 3/3
- **Files modified:** 7 (1 created, 5 modified, 1 deleted)

## Accomplishments

- `prisma/sql/moodentry-localdate-index-remove.sql`: single `DROP INDEX IF EXISTS "MoodEntry_userId_localDate_key"` with a header stating it is idempotent, non-destructive, and runs after `db push`.
- `entrypoint.sh` now drops the legacy index after `prisma db push`, fails closed with `exit 1`, and keeps `set -euo pipefail` / `exec node server.js`.
- `prisma/schema.prisma` `MoodEntry` gained `@@index([userId, localDate])` (non-unique). No `@unique`/`@@unique` added.
- `scripts/backfill-local-dates.ts` reports duplicates as `(allowed)` and prints `Legacy unique index present: yes|no` plus `Day index present: yes|no`; backfill behaviour, `--dry-run`, and "No rows were deleted or merged." unchanged.
- Deleted `prisma/sql/moodentry-localdate-unique.sql`; no references remain in runtime or docs (only historical `.planning/` artifacts).
- `docs/DEPLOYMENT.md` and `docs/CONFIGURATION.md` describe push → drop index → start server and state duplicates are not an error.

## Task Commits

None — commit/add intentionally skipped per orchestrator override (AGENTS.md requires user confirmation before committing).

## Disposable Postgres Proof (Task 3)

Throwaway `postgres:16` container `gsd11-pg` on `127.0.0.1:55432`; project DB never touched.

| Step | Command result | Exit |
|------|----------------|------|
| Start container | `gsd11-pg` created | 0 |
| Wait ready | `pg_isready` ready after 1s | 0 |
| `prisma db push --skip-generate` | rejected: unknown option (Prisma 7.8) | 1 |
| `prisma db push` (retry without flag) | schema in sync | 0 |
| Indexes after push | pkey, userId_category_idx, userId_date_idx, **userId_localDate_idx**; legacy absent | 0 |
| Pre-create legacy unique index | `CREATE INDEX` | 0 |
| Drop run 1 | `Script executed successfully.` | 0 |
| Drop run 2 (idempotency) | `Script executed successfully.` | 0 |
| Assert legacy absent / day index present | `legacy=[]`, `day=[MoodEntry_userId_localDate_idx]` | 0 |
| Insert 1 user + 2 same-day MoodEntry rows | `INSERT 0 1` / `INSERT 0 2` | 0 |
| Assert same-day count | `count=[2]` | 0 |
| Backfill `--dry-run` against disposable DB | duplicates 1 (allowed); legacy no; day yes | 0 |
| `docker rm -f gsd11-pg` | container gone | 0 |

Post-drop index definitions confirmed non-unique:
`CREATE INDEX "MoodEntry_userId_localDate_idx" ON public."MoodEntry" USING btree ("userId", "localDate")`.

## Plan Verification Results

| Check | Result |
|-------|--------|
| `sh -n entrypoint.sh` | PASS |
| `DIRECT_URL=postgresql://u:p@127.0.0.1:1/x npx prisma validate` | PASS (`schema is valid`) |
| Old SQL absent from entrypoint/docs | PASS |
| New SQL has DROP and no `CREATE UNIQUE INDEX` | PASS |
| Schema has `@@index([userId, localDate])` | PASS |
| Backfill references both index names | PASS |
| Disposable proof (two same-day rows) | PASS |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `prisma db push --skip-generate` no longer exists in Prisma 7.8**
- **Found during:** Task 3
- **Issue:** Plan's proof command used `--skip-generate`; Prisma 7.8 rejects it as an unknown option (generate is no longer implied by `db push`).
- **Fix:** Ran `npx prisma db push` without the flag. No product files changed.
- **Verification:** Schema pushed in 90ms; index list confirmed below.
- **Committed in:** n/a (no commits)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Proof still exactly equivalent; only the obsolete CLI flag was dropped.

## Issues Encountered

- None beyond the Prisma CLI flag above.

## User Setup Required

None.

## Known Stubs

None.

## Threat Flags

None — no new trust-boundary surface. T-11-01 mitigated by static SQL + `IF EXISTS` + `exit 1`; T-11-02 mitigated by the new non-unique index (verified present); T-11-04 unchanged backfill scope; T-11-SC container removed after the check.

## Next Phase Readiness

- ML-02 DB invariant removed; API/UI plans (11-02+) can now create multiple same-day logs.
- Working tree also contains unrelated in-flight changes from other plans — left untouched.
- Commit deferred pending user confirmation (AGENTS.md).

---

*Phase: 11-multiple-mood-logs-per-day*
*Completed: 2026-12-05*

## Self-Check: PASSED

- 7/7 product files present; old SQL removed
- Disposable `gsd11-pg` container removed
- No commits made by design (override)
