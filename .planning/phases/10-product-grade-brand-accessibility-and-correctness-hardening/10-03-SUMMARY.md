---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 03
subsystem: data-integrity
tags: [import, duplicates, validation, prisma, partial-unique-index, tdd]
requires:
  - lib/dates (isValidDateOnly, utcDateOnly)
  - lib/mood-validation (moodImportEntrySchema, normalizeImportedEntry)
provides:
  - validated import `date` field (garbage dates rejected at 400)
  - lib/api/import-plan.ts `decideImportAction` decision matrix
  - per-row duplicate-day handling in /api/user/import
  - prisma/sql/moodentry-localdate-unique.sql partial unique index artefact
  - backfill script index-presence report
affects:
  - app/api/user/import/route.ts
  - lib/mood-validation.ts
  - prisma/schema.prisma
  - scripts/backfill-local-dates.ts
  - components/settings/data-import.tsx
tech-stack:
  added: []
  patterns:
    - "Pure decision functions in lib/api/* keep the route a thin transaction shell"
    - "TDD: failing test file first, then minimal implementation"
key-files:
  created:
    - lib/api/import-plan.ts
    - tests/import-duplicate.test.ts
    - prisma/sql/moodentry-localdate-unique.sql
  modified:
    - lib/mood-validation.ts
    - app/api/user/import/route.ts
    - prisma/schema.prisma
    - scripts/backfill-local-dates.ts
    - components/settings/data-import.tsx
key-decisions:
  - "Import treats an occupied (userId, localDate) as a conflict, never an overwrite or merge"
  - "Partial unique index lives in raw SQL because Prisma cannot express filtered indexes; must be re-applied after db push"
  - "Same-id duplicate skip avoids the day lookup to avoid clashing with the row itself"
requirements-completed: [DATA-02, DATA-03, DATA-04]
metrics:
  tasks_completed: 2
  tasks_blocked: 1
  files_changed: 8
  completed: 2026-12-05
---

# Phase 10 Plan 03: Import Duplicate-Day Hardening Summary

Validated import dates plus a pure create/skip/conflict decision matrix that stops legacy v1 exports from creating a second row on an existing local day.

## What Was Built

### Task 1 — Validate imported `date` before normalization (TDD)

- `tests/import-duplicate.test.ts` created first; the garbage-date case failed against `z.string().min(1)` (RED confirmed), then passed after the schema change.
- `lib/mood-validation.ts`: extracted the ISO/date-only refinement into a required `dateTimeSchema`, set `optionalDateTimeSchema = dateTimeSchema.optional()`, and changed `moodImportEntrySchema.date` from `z.string().min(1)` to `dateTimeSchema`.
- `normalizeImportedEntry` unchanged; `localDate` schema not relaxed.

### Task 2 — Decide create/skip/conflict per row and enforce it in import (TDD)

- New `lib/api/import-plan.ts` exporting `ImportAction` and pure `decideImportAction({ entryId, existingSameId, existingSameDay, userId })`.
- Rules: same id + another owner or changed content → `conflict`; same id + same owner + same content → `skip`; unknown id or no id landing on an occupied local day → `conflict`; otherwise `create`.
- `app/api/user/import/route.ts`: keeps the advisory lock and transaction; looks up the same-id row, skips the day lookup only when that row already covers `normalized.localDate`, otherwise runs `findFirst({ where: { userId, localDate: normalized.localDate } })`, then switches on `decideImportAction`. Return contract still `{ imported, skipped, conflicts, newlyUnlocked }`.
- `components/settings/data-import.tsx`: corrected the preview copy ("Date/category duplicates are preserved" was now false) to describe the day-duplicate conflict.

### Task 3 — Schema change and partial unique index (BLOCKED on database)

Repo-side deliverables are in place:

- `prisma/schema.prisma`: removed `@@index([userId, localDate])` from `MoodEntry`; `localDate` remains nullable.
- `prisma/sql/moodentry-localdate-unique.sql`: `CREATE UNIQUE INDEX IF NOT EXISTS "MoodEntry_userId_localDate_key" ON "MoodEntry" ("userId", "localDate") WHERE "localDate" IS NOT NULL;` with a header explaining why it must be re-applied after `prisma db push`.
- `scripts/backfill-local-dates.ts`: after the duplicate report, queries `pg_indexes` and prints `Partial unique index present: yes|no` for `MoodEntry_userId_localDate_key`. No deletes/merges added.

Database steps could not run — see Blockers.

## Verification

| Command | Result |
|---------|--------|
| `rm -rf .next && npm run typecheck` | exit 0 |
| `npx tsx --test tests/import-duplicate.test.ts` | exit 0 — 8 pass |
| `npm test` | exit 0 — 57 pass |
| `npx prisma validate` | **BLOCKED** — Prisma CLI hangs indefinitely in this environment (also `./node_modules/.bin/prisma validate`, `prisma -v`, even outside the repo) |
| `npx tsx scripts/backfill-local-dates.ts --dry-run` | exit 1 — `PrismaClientKnownRequestError` `ECONNREFUSED` from `moodEntry.findMany` |
| `npx prisma db push` / `npx prisma db execute --file prisma/sql/moodentry-localdate-unique.sql --schema prisma/schema.prisma` | not attempted — DB refuses connections and the Prisma CLI cannot start (proven by `prisma -v` and `prisma validate` hanging) |

## Acceptance Criteria

| Criterion | Status |
|-----------|--------|
| `moodImportEntrySchema.shape.date` is the refined schema | PASS |
| Garbage date produces a safe-parse failure | PASS (test) |
| Valid date-only and ISO timestamp still parse | PASS (test) |
| `decideImportAction` pure and covered by six cases | PASS (8 tests total) |
| Route performs a duplicate-day lookup for every would-be create | PASS (code review of route loop) |
| No create path when `(userId, normalized.localDate)` is taken | PASS |
| Same-user same-content id import still `skip` | PASS (test) |
| `prisma/schema.prisma` no longer declares non-unique index | PASS |
| `prisma/sql/moodentry-localdate-unique.sql` exists with predicate | PASS |
| `npx prisma validate` passes | BLOCKED (CLI hangs) |
| Backfill script prints index-presence line | Code added; run BLOCKED (ECONNREFUSED) |
| Post-check reports unique index present + zero duplicates | BLOCKED (DB unreachable) |

## Deviations from Plan

1. **[Rule 3 - Blocker] Prisma CLI cannot start in this environment**
   - Found during: Task 3, first `npx prisma validate`.
   - Issue: `npx prisma validate` produced no output for 120s+; direct `./node_modules/.bin/prisma validate` and `./node_modules/.bin/prisma -v` (both inside and outside the repo) hang the same way. Not a schema error — the CLI never reaches schema parsing.
   - Action: did not fake validation; repo schema change is a single index-line deletion and the SQL artefact is literal DDL from the plan.

2. **[Rule 3 - Blocker] Database unreachable (`ECONNREFUSED`)**
   - Found during: Task 3 Step 1 pre-check.
   - Issue: `npx tsx scripts/backfill-local-dates.ts --dry-run` fails in `moodEntry.findMany` with `code: 'ECONNREFUSED'` (`DATABASE_URL`/`DIRECT_URL` target not listening).
   - Action: per instructions, stopped before any `db push`/index application. No `--accept-data-loss` was used.

3. **[Rule 2 - Missing critical] Stale import UI copy**
   - Found during: Task 2 read of `components/settings/data-import.tsx`.
   - Issue: copy claimed date duplicates are preserved, contradicting the new conflict behaviour.
   - Fix: one-sentence copy update. No logic change.

## Blockers (operator action required)

With a reachable dev/staging Postgres and a working Prisma CLI:

```bash
npx tsx scripts/backfill-local-dates.ts --dry-run   # must report 0 duplicate groups
npx prisma db push                                  # abort if data-loss prompt appears
npx prisma db execute --file prisma/sql/moodentry-localdate-unique.sql --schema prisma/schema.prisma
npx tsx scripts/backfill-local-dates.ts --dry-run   # expect: Partial unique index present: yes
```

If duplicate groups > 0, resolve them by hand first; the script intentionally never deletes or merges.

## Known Stubs

None.

## Threat Surface

- T-10-07 (duplicate-day tampering): mitigated in code; DB-level index still pending the blocked migration.
- T-10-08 (garbage `date` DoS): mitigated — refined Zod schema rejects before the transaction.
- T-10-09 (id-based info disclosure): mitigated — `existingSameId.userId` must equal the session user, else `conflict`.
- T-10-10 (schema push): mitigated procedureally — duplicate pre-check gate; no `--accept-data-loss` used.

## Commits

None. Per the user's AGENTS.md confirmation rule, all edits are left uncommitted for review.

## Self-Check

- `lib/api/import-plan.ts` exists — PASS
- `tests/import-duplicate.test.ts` exists — PASS
- `prisma/sql/moodentry-localdate-unique.sql` exists — PASS
- Typecheck + import tests + full suite pass — PASS
- Database/index applied — FAILED (environment: `ECONNREFUSED`, Prisma CLI hang) — tracked under Blockers
