---
phase: 12-installable-pwa-with-safe-offline-logging
plan: 04
subsystem: infra
tags: [reminders, scheduler, prisma, resend, email, instrumentation, dst, idempotency]

# Dependency graph
requires:
  - phase: 12-installable-pwa-with-safe-offline-logging (12-02)
    provides: UserProfile.remindersEnabled/reminderHour, ReminderDelivery @@unique([userId, localDate]), lib/prisma-errors
  - phase: 12-installable-pwa-with-safe-offline-logging (12-01)
    provides: profile API/hooks, settings shell
provides:
  - Pure timezone/DST reminder due predicate (localHourInTimeZone, isReminderDue)
  - Claim-then-send reminder sweep with injected db/send/now
  - Guarded scheduler (kill switch, missing-config no-op, overlap guard, stop)
  - Node-only instrumentation bootstrap and server-only wiring wrapper
  - sendReminderEmail on the existing Resend path
  - Profile reminder API fields and opt-in Settings card (default off)
  - Docker builder copies instrumentation.ts
affects: [12-06 verification, future push-notification work, deployment docs]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pure service modules with injected dependencies (db/send/now, env/globalState/timers) so tests run without DATABASE_URL"
    - "DB unique claim created before external side effect; delete claim on failure so the next tick retries"
    - "localHour >= reminderHour for DST spring-forward safety"

key-files:
  created:
    - lib/reminders/schedule.ts
    - lib/reminders/sweep.ts
    - lib/reminders/scheduler.ts
    - lib/reminders/server.ts
    - instrumentation.ts
    - components/settings/reminder-settings.tsx
    - tests/reminder-schedule.test.ts
    - tests/reminder-sweep.test.ts
    - tests/reminder-scheduler.test.ts
  modified:
    - lib/email.ts
    - app/api/user/profile/route.ts
    - lib/api/profile.ts
    - app/(app)/settings/page.tsx
    - Dockerfile

key-decisions:
  - "Claim (userId, localDate) in ReminderDelivery before sending; P2002 means another process won"
  - "Sweep and scheduler stay pure; only lib/reminders/server.ts imports server-only, Prisma, and email"
  - "Settings toggle reuses Button with aria-pressed and the existing Select instead of adding a Switch primitive"
  - "Scheduler no-ops with one info log for REMINDER_SCHEDULER=off or missing RESEND_API_KEY/EMAIL_FROM"

patterns-established:
  - "Reminder failure logs contain only { userId, localDate }; no email, name, or secrets"
  - "Per-user try/catch in the sweep so one failure cannot abort the batch"

requirements-completed: [PWA-06]

# Metrics
duration: 20min
completed: 2026-12-05
---

# Phase 12 Plan 04: Reminder Scheduler Summary

**Email-only reminder scheduler started from instrumentation, with a DST-safe due check, a database claim that prevents double-sends, and an opt-in Settings toggle persisted through the profile API**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-12-05T22:04:00Z
- **Completed:** 2026-12-05T22:24:00Z
- **Tasks:** 3 / 3
- **Files modified:** 14 (9 created, 5 modified)

## Accomplishments

- `instrumentation.ts` starts the scheduler only when `NEXT_RUNTIME === "nodejs"` and imports only the server wrapper; the `globalThis` guard prevents a second interval per process.
- The sweep claims `(userId, localDate)` before sending, skips duplicate claims (`P2002`), skips banned users, invalid timezones, users below their reminder hour, and users who already logged; a failed send releases the claim for the next 5-minute tick.
- DST behaviour is unit-tested: a 02:00 reminder still fires on spring-forward, and the repeated fall-back hour cannot double-send because only the first claim wins.
- Settings shows an opt-in toggle (default off, `aria-pressed`) and an hour picker constrained to 0–23, with loading/error/retry states matching existing cards.
- The Docker builder now copies `instrumentation.ts`, so standalone output actually contains the scheduler bootstrap.

## Task Commits

No commits were created: the parent executor instructed work to remain in the working tree.

## Files Created/Modified

- `lib/reminders/schedule.ts` — `localHourInTimeZone` and `isReminderDue` (`>=`, validates hours, reuses `isValidTimeZone`).
- `lib/reminders/sweep.ts` — pure claim-then-send sweep over `userProfile`, `moodEntry`, `reminderDelivery`.
- `lib/reminders/scheduler.ts` — guarded 5-minute interval with kill switch, config check, overlap guard, and stop function.
- `lib/reminders/server.ts` — the only server-only module; wires Prisma, `sendReminderEmail`, `process.env`, `globalThis`, and real timers.
- `instrumentation.ts` — Node-runtime bootstrap calling `startReminderSchedulerOnServer`.
- `lib/email.ts` — adds `sendReminderEmail` (escaped name/date, no mood data or user id) and generalizes the config error; password-reset delivery recording untouched.
- `app/api/user/profile/route.ts` — validates `remindersEnabled` and `reminderHour` (int 0–23).
- `lib/api/profile.ts` — client contract fields for both reminder values.
- `components/settings/reminder-settings.tsx` — opt-in card using `useProfile`/`useUpdateProfile`, Button `aria-pressed`, existing `Select`.
- `app/(app)/settings/page.tsx` — renders `<ReminderSettings />` after achievements.
- `Dockerfile` — `COPY instrumentation.ts ./` in the builder stage.
- `tests/reminder-schedule.test.ts` — half-hour zone, spring-forward, fall-back, invalid timezone.
- `tests/reminder-sweep.test.ts` — below-hour, existing entry, banned/invalid tz, claim-before-send, P2002 skip, failure releases claim, one failure does not block the next user, logs exclude email/name.
- `tests/reminder-scheduler.test.ts` — second start no-op, kill switch, missing config, overlap guard, stop clears interval.

## Decisions Made

- Kept `runReminderSweep({ db, send, now })` with all three dependencies required, so unit tests never import Prisma or email.
- Used `prisma as unknown as ReminderSweepDb` only in `lib/reminders/server.ts` to keep the sweep's structural types independent of generated Prisma types.
- Added a per-profile `try/catch` around the sweep body to guarantee "one failing user does not abort the loop" for unexpected db errors as well as send errors.
- Left `globalState.reminderSchedulerStarted` set after stop; the stop function is not used in production and the guard continues to prevent accidental double registration.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Per-profile error isolation in the sweep**
- **Found during:** Task 1
- **Issue:** The planned shape only handled send failures; a non-P2002 claim error or entry-query error would reject the whole sweep and skip later eligible users.
- **Fix:** Wrapped each profile's work in a `try/catch` that logs only `{ userId }` and continues.
- **Files modified:** `lib/reminders/sweep.ts`
- **Verification:** `tests/reminder-sweep.test.ts` — "one failing user does not stop a later eligible user"; all 8 sweep tests pass.
- **Committed in:** not committed (working tree).

**2. [Rule 3 - Blocking] Verification environment: iCloud-evicted `node_modules`**
- **Found during:** Task 1 verification
- **Issue:** 51,809 files under `node_modules` are iCloud `compressed,dataless` placeholders. In-repo `tsc --noEmit` reads each through iCloud at ~0.75 s/file (stalled >7 min at ~2 s CPU), so `npm run typecheck` cannot complete in the working tree.
- **Fix:** Rsynced the working tree (excluding `node_modules`, `.git`, `.next`, `.opencode`, `.codegraph`, `graphify-out`, `.planning`) to a local temp directory, ran `npm ci` from the same lockfile, and ran `npx tsc --noEmit` there: exit 0 in 3.5 s.
- **Files modified:** none (verification mirror only).
- **Verification:** `rsync` copied the exact source files; `npm ci` exit 0; `npx tsc --noEmit` exit 0.
- **Committed in:** not committed (working tree).

---

**Total deviations:** 2 (1 missing-critical hardening, 1 verification-environment workaround)
**Impact on plan:** No scope creep. The sweep hardening is required by the plan's own acceptance criterion about not aborting the loop; the typecheck mirror was necessary because the repo's dependencies are iCloud placeholders.

## Issues Encountered

- A concurrent executor was also running `npm run typecheck` against the same iCloud-backed tree, worsening the read contention. No files owned by other plans (`lib/offline/*`, `proxy.ts`, `public/sw.js`, offline UI) were touched.
- `npm run build` and the manual DB smoke test were not run: the build would hit the same iCloud read stall, and no database is provisioned in this environment. The mirror typecheck plus the full unit suite cover the code paths plan verification can exercise without a DB.

## User Setup Required

- Reminder delivery reuses the existing Resend configuration: `RESEND_API_KEY` and `EMAIL_FROM` must be set in deployment. Without them the scheduler logs one info line and does not start.
- Optional kill switch: `REMINDER_SCHEDULER=off`.

## Next Phase Readiness

- Reminders are opt-in, default off, email-only, and persisted through the profile API; the settings card is live on the Settings page.
- Deployment image now contains `instrumentation.ts`; `prisma db push` in `entrypoint.sh` creates the reminder columns and `ReminderDelivery` table from the 12-02 schema.
- Before shipping, run `npm run build` and the manual one-email smoke test on a machine whose `node_modules` is fully materialized.

## Self-Check: PASSED

- `lib/reminders/schedule.ts`, `sweep.ts`, `scheduler.ts`, `server.ts`, `instrumentation.ts`, `components/settings/reminder-settings.tsx`, and all three test files exist.
- Pure modules contain no `server-only`, `@/lib/prisma`, or `@/lib/email` import (grep returned NONE).
- `npx tsx --test tests/reminder-schedule.test.ts tests/reminder-sweep.test.ts tests/reminder-scheduler.test.ts` — 16/16 pass, exit 0.
- `npm test` in the repo — 105/105 pass, exit 0.
- Mirror `npx tsc --noEmit` — exit 0.
- No commits created (parent instruction).

---
*Phase: 12-installable-pwa-with-safe-offline-logging*
*Completed: 2026-12-05*
