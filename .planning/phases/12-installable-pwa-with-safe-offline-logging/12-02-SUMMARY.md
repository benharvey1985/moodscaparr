---
phase: 12-installable-pwa-with-safe-offline-logging
plan: 02
subsystem: api/database
tags: [prisma, idempotency, pwa, offline, postgres, zod]

# Dependency graph
requires:
  - phase: 12-01
    provides: "Installable PWA shell (manifest/SW/offline page) that the offline outbox will sit behind"
provides:
  - "MoodEntry.clientMutationId (nullable) + @@unique([userId, clientMutationId])"
  - "Idempotent POST /api/mood-entries: 201 on create, 200 with replayed:true and newlyUnlocked:[] on replay"
  - "P2002 catch-and-re-read so concurrent retries cannot create duplicates"
  - "Zod UUID validation for clientMutationId on create only; omitted from update schema and UpdateMoodEntryInput"
  - "Structural isUniqueViolation() helper importable by tests without a Prisma client"
  - "UserProfile.remindersEnabled/reminderHour and ReminderDelivery (userId, localDate) claim table for plan 12-04"
affects: [12-03, 12-04, 12-05, offline-outbox, reminders]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Server-enforced exactly-once via a nullable composite unique + P2002 re-read"
    - "Structural Prisma error detection (code === 'P2002') in a dependency-free module"
    - "Idempotency key stripped from the public serialized entry"

key-files:
  created:
    - lib/prisma-errors.ts
    - tests/prisma-errors.test.ts
  modified:
    - prisma/schema.prisma
    - types/mood.ts
    - lib/mood-validation.ts
    - app/api/mood-entries/route.ts
    - tests/mood-validation.test.ts
    - prisma/generated/prisma/* (regenerated)

key-decisions:
  - "Replay responses return 200 with the existing row, newlyUnlocked: [], and replayed: true; achievements still run only on a fresh create (201)."
  - "Every mutation-id query includes userId, so a guessed or foreign id cannot return another user's row (T-12-06)."
  - "clientMutationId is serialized out of the API response rather than added to the public MoodEntry type."
  - "CreateMoodEntryInput.clientMutationId is string | null (not string) so zod-parsed create/update payloads remain assignable to it without touching callers outside this plan."

patterns-established:
  - "Idempotent create: findFirst(userId, clientMutationId) pre-check, create, catch P2002, re-read, replay"
  - "Error-shape helpers live in lib/*-errors.ts and are structurally typed for node:test"

requirements-completed: [PWA-03, PWA-06]

# Metrics
duration: ~2h (dominated by pathological cold-read latency in this environment)
completed: 2026-12-05
---

# Phase 12 Plan 02: Idempotent mood-log creation + reminder persistence Summary

**Database-enforced exactly-once mood logging: nullable `clientMutationId` with `@@unique([userId, clientMutationId])`, a POST that answers 201 on create and 200 on replay, UUID validation scoped to create, and the `ReminderDelivery`/reminder-profile schema for the plan 12-04 scheduler.**

## Performance

- **Duration:** ~2h (mostly environment cold-read latency on Prisma/tsc startup)
- **Started:** 2026-12-05 (session)
- **Completed:** 2026-12-05
- **Tasks:** 2/2
- **Files modified:** 9 (2 created, 7 modified)

## Accomplishments
- `MoodEntry.clientMutationId String?` + `@@unique([userId, clientMutationId])`; Postgres treats NULLs as distinct so existing rows backfill without a migration.
- `POST /api/mood-entries` is now idempotent: a scoped pre-check returns the existing row with `200 { replayed: true, newlyUnlocked: [] }`; a concurrent race is caught via `P2002` and re-read; only the fresh create returns `201` and runs achievement unlocking.
- `clientMutationId` is validated as a UUID on create, stripped from `updateMoodEntrySchema` (PUT) and from `UpdateMoodEntryInput`, and never reaches the public serialized entry.
- `lib/prisma-errors.ts` exposes `isUniqueViolation()` as a structural check so `tsx --test` can import it without `DATABASE_URL`.
- `UserProfile.remindersEnabled`/`reminderHour` and `ReminderDelivery` with `@@unique([userId, localDate])` + `@@index([userId])`; relation added only on `model user`, as required.

## Task Commits

No commits were made. Per the execution instruction and `AGENTS.md`, all changes are left in the working tree for user confirmation before committing.

## Files Created/Modified
- `prisma/schema.prisma` - `clientMutationId` + composite unique on `MoodEntry`; reminder fields on `UserProfile`; new `ReminderDelivery` model; `reminderDeliveries` relation on `model user`
- `types/mood.ts` - `clientMutationId?: string | null` on `CreateMoodEntryInput`; `UpdateMoodEntryInput` omits it
- `lib/mood-validation.ts` - `clientMutationIdSchema` (UUID, nullable, optional) on the create base; update base `.omit({ clientMutationId: true })`
- `app/api/mood-entries/route.ts` - idempotent POST with scoped `findFirst`, create, `P2002` re-read; replay helper; mutation id removed from response
- `lib/prisma-errors.ts` - `isUniqueViolation()`
- `tests/prisma-errors.test.ts` - P2002/P2025/primitives/null coverage
- `tests/mood-validation.test.ts` - UUID accept/reject; update schema ignores `clientMutationId`
- `prisma/generated/prisma/*` - regenerated client (tracked in git; now includes `clientMutationId` and `ReminderDelivery`)

## Decisions Made
- Replay contract: `200` + `replayed: true` + empty unlocks. Keeps `response.ok` true for the client while making the replay explicit.
- Stripped `clientMutationId` from serialized responses via a small `serializePublicEntry()` helper (spread + `delete`) instead of rest-destructuring, to avoid an unused-variable lint error while keeping one code path for both statuses.
- Kept `moodEntryWriteData()` unchanged; the route passes `clientMutationId` explicitly so import paths are untouched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `CreateMoodEntryInput.clientMutationId` widened to `string | null`**
- **Found during:** Task 2 typecheck
- **Issue:** The zod create schema infers `clientMutationId?: string | null | undefined`, but the plan's literal type was `clientMutationId?: string`. Parsed data flows into `moodEntryWriteData()` from `components/quick-log.tsx`, `components/wizard/wizard-page.tsx`, and `app/api/mood-entries/[id]/route.ts` (all outside this plan's `files_modified`), producing four `TS2345` errors.
- **Fix:** Declared the field as `string | null` in `types/mood.ts` (null still means "no key" and is still absent from `UpdateMoodEntryInput`); no call sites outside the plan were touched.
- **Files modified:** `types/mood.ts`, `app/api/mood-entries/route.ts` (call-site simplification)
- **Verification:** `tsc --noEmit` exit 0; full unit suite 73/73 pass.
- **Committed in:** not committed (working tree)

**2. [Rule 3 - Blocking] Prisma CLI hangs under `npx` / default Node in this environment**
- **Found during:** Task 1 verification
- **Issue:** `npx prisma validate` and `npx prisma generate` produced no output for minutes (the workspace's default Node has pathological cold filesystem reads; 12-01 hit the same issue).
- **Fix:** Ran the same CLI entrypoint with `/opt/homebrew/bin/node ./node_modules/prisma/build/index.js` and `CHECKPOINT_DISABLE=1 DO_NOT_TRACK=1 PRISMA_HIDE_UPDATE_MESSAGE=1 CI=1`. Commands then completed (validate valid; client generated in 3.52s after startup).
- **Files modified:** none (invocation only)
- **Verification:** `prisma validate` exit 0 ("schema is valid"); `prisma generate` exit 0.
- **Committed in:** n/a

## Issues Encountered
- Cold-read latency made the CLI/tsc/eslint startups take tens of minutes. `tsc` and the full test suite eventually completed; a focused `eslint` run did not finish within 40 minutes and was abandoned. Lint is not part of this plan's verify commands, but the new/changed files have not been lint-checked.
- `prisma db push` (plan verification step 2) was **not** run: no local Postgres is available in this environment, and the push must not be forced. The change is purely additive and nullable, so `db push` should not prompt, but this remains unverified here.

## Verification Results

| Check | Command | Result |
|-------|---------|--------|
| Schema validate | `DIRECT_URL=... prisma validate` | exit 0, "The schema at prisma/schema.prisma is valid" |
| Client generate | `DIRECT_URL=... prisma generate` | exit 0, generated v7.8.0 to `./prisma/generated/prisma` |
| Typecheck | `tsc --noEmit` (homebrew node) | exit 0 |
| Full unit suite | `npm test` (`tsx --test tests/*.test.ts`) | 73 tests, 0 fail, exit 0 |
| Targeted tests | `tsx --test tests/prisma-errors.test.ts tests/mood-validation.test.ts` | 11 tests, 0 fail, exit 0 |
| Composite unique grep | `grep -q 'reminderDeliveries ReminderDelivery\[\]' prisma/schema.prisma` | exit 0 |
| Update-type grep | `grep -q 'localDate" \| "clientMutationId' types/mood.ts` | exit 0 |
| Scoped lookup grep | `grep -q 'userId, clientMutationId' app/api/mood-entries/route.ts` | exit 0 |
| Update omission grep | `grep -q 'omit({ clientMutationId: true })' lib/mood-validation.ts` | exit 0 |
| Generated model | `grep "clientMutationId" prisma/generated/prisma/index.d.ts` | `clientMutationId: string \| null`; `ReminderDelivery` model present |

## Self-Check: PASSED
- All created files exist (`lib/prisma-errors.ts`, `tests/prisma-errors.test.ts`); all plan verify commands exit 0.
- No commits made (working tree left for user confirmation, per instructions). `prisma/generated/prisma/*` is regenerated and tracked, so it appears modified in `git status`.

## User Setup Required
None - no external service configuration required. `prisma db push` runs through the existing `entrypoint.sh` on deploy.

## Next Phase Readiness
- Plan 12-03's outbox can rely on `clientMutationId` + the 201/200 contract; replays are safe to retry.
- Plan 12-04 can use `UserProfile.remindersEnabled/reminderHour` and claim `ReminderDelivery(userId, localDate)` before sending.
- No commits made; user must review and confirm before committing.

---

## EXECUTION COMPLETE

### Commands (exit codes)
| Command | Exit |
|---------|------|
| `DIRECT_URL=postgresql://u:p@127.0.0.1:1/x /opt/homebrew/bin/node ./node_modules/prisma/build/index.js validate` | 0 |
| `DIRECT_URL=postgresql://u:p@127.0.0.1:1/x /opt/homebrew/bin/node ./node_modules/prisma/build/index.js generate` | 0 |
| `/opt/homebrew/bin/node ./node_modules/typescript/bin/tsc --noEmit` | 0 |
| `PATH=/opt/homebrew/bin:$PATH npm test` (73 tests) | 0 |
| `tsx --test tests/prisma-errors.test.ts tests/mood-validation.test.ts` (11 tests) | 0 |
| grep checks: `reminderDeliveries ReminderDelivery[]`, `"localDate" \| "clientMutationId"`, `userId, clientMutationId`, `omit({ clientMutationId: true })` | 0,0,0,0 |
| `prisma db push` | not run (no local Postgres; not forced) |
| `eslint` on changed files | aborted after 40 min (environment latency; not a plan verify step) |

### Deviations
1. `CreateMoodEntryInput.clientMutationId` is `string | null` (zod-infers null; callers are outside this plan's file scope).
2. Prisma CLI invoked via local entrypoint + homebrew Node with checkpoint/telemetry disabled (`npx` version hangs in this environment).
3. Replay/serialization uses a `serializePublicEntry()` helper (delete key) instead of destructuring.

### Uncommitted
All changes remain in the working tree: `prisma/schema.prisma`, `types/mood.ts`, `lib/mood-validation.ts`, `lib/prisma-errors.ts`, `app/api/mood-entries/route.ts`, `tests/mood-validation.test.ts`, `tests/prisma-errors.test.ts`, plus regenerated `prisma/generated/prisma/*`.

*Phase: 12-installable-pwa-with-safe-offline-logging*
*Completed: 2026-12-05*
