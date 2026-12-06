---
phase: 12-installable-pwa-with-safe-offline-logging
verified: 2026-12-06T04:05:00Z
status: human_needed
score: 6/6 success criteria verified
overrides_applied: 0
gaps: []
human_verification:
  - test: "Install prompt on a real Chrome/Edge/Android device"
    expected: "An Install affordance appears (or browser install UI is available) and installing launches standalone at /dashboard"
    why_human: "Headless Chromium in Playwright does not fire beforeinstallprompt; installability is a browser/device decision."
  - test: "iOS Add to Home Screen"
    expected: "Safari shows Share -> Add to Home Screen and the installed icon opens standalone"
    why_human: "Requires real Safari/iOS; the spec simulates the iPhone UA and display-mode only."
  - test: "One real reminder email"
    expected: "With RESEND_API_KEY/EMAIL_FROM set, an opted-in user receives one email per local day and none after logging"
    why_human: "External Resend delivery and inbox receipt cannot be asserted from the codebase; unit tests cover claim/due logic only."
---

# Phase 12: Installable PWA with safe offline logging — Verification Report

**Phase Goal:** Make Moodscaparr installable and usable offline without reintroducing cross-account data leaks or non-idempotent sync.
**Verified:** 2026-12-06T04:05:00Z
**Status:** human_needed (no code gaps; three real-device/external checks remain)
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths (roadmap success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Manifest/icons/install prompt work on Chrome/Edge/Android; iOS Add to Home Screen guide shown | ✓ VERIFIED | `app/manifest.ts:3-20` (name/start_url/scope/standalone/colors + 192/512/maskable); `public/icons/{icon-192,icon-512,maskable-512,apple-touch-icon}.png` measured 192/512/512/180 via `sips`; `app/layout.tsx:30-38,75` (apple icon, appleWebApp, SW registration); `components/pwa/install-prompt.tsx:60-71,95-99` (`beforeinstallprompt`, iOS Share → Add to Home Screen); `e2e/install-prompt.spec.ts` passes; `e2e/pwa-assets.spec.ts` proves manifest/icons are public 200 |
| 2 | SW caches static assets + offline page only; authenticated HTML/API never cached | ✓ VERIFIED | `public/sw.js:6-15` precaches only `/offline.html`; `:44-52` returns early for non-GET, cross-origin, and `/api/`; `:53-67` navigations are network-only with offline fallback, never `cache.put`; `:69-72` cache-first only `/_next/static/` + `/icons/`; manifest network-only. `e2e/offline-replay.spec.ts:36-47` asserts no cached `/api/`, app routes, `/auth/`, and only `/offline.html` may be HTML — passes |
| 3 | Offline outbox is per-user, cleared on logout, replay idempotent via client mutation id | ✓ VERIFIED | `lib/offline/db.ts:3-5,19-22` IndexedDB `moodscaparr-offline/outbox` with `userId` index; `:65-70,90-130` per-user list/delete and no global clear; `lib/session-cleanup.ts:60-81` awaited `deleteOutboxForUser` + non-static cache wipe; `components/nav-user.tsx:52-67` and `components/settings/delete-account.tsx:113` call it on sign-out/account deletion; `prisma/schema.prisma:99,105` `clientMutationId String?` + `@@unique([userId, clientMutationId])`; `app/api/mood-entries/route.ts:74-106` scoped pre-check, P2002 catch/re-read, 200 replay; `lib/api/mood-entries.ts:103-120` stamps a UUID on every queued create. `e2e/cross-user-isolation.spec.ts` and `e2e/offline-replay.spec.ts` pass (exactly one row, zero cross-account rows) |
| 4 | Conflicts offer replace/keep/discard; no field-level merge | ✓ VERIFIED | `lib/offline/conflict.ts:52-60` planner: discard→delete, keep→create with new mutation id, replace→update only with `existingId` else prefill; `components/offline/conflict-dialog.tsx:109-129` three buttons (Discard queued / Keep both / Replace existing); `:58-82` replace is a whole-entry PUT, keep re-POSTs, prefill routes to the wizard. No field-merge code path exists |
| 5 | Reminder scheduler actually runs in deployment; email-first, opt-in, DST/timezone-aware | ✓ VERIFIED | `instrumentation.ts:1-6` bootstraps on `NEXT_RUNTIME === "nodejs"`; `Dockerfile:30` copies `instrumentation.ts` into the builder and `:43-45` ships the standalone output; the compiled standalone chunk `.next/standalone/.next/server/chunks/_09g4f4p._.js` contains the scheduler, and the production standalone server logged `Reminder scheduler disabled: REMINDER_SCHEDULER=off` during E2E, proving `register()` ran; `lib/reminders/scheduler.ts:27-55` guarded interval; `lib/reminders/sweep.ts:59-118` claim-then-send with banned/tz/logged/skip; `lib/reminders/schedule.ts:17-36` local-hour `>=` (spring-forward safe) with fall-back deduped by the `(userId, localDate)` claim; default `remindersEnabled=false` (`prisma/schema.prisma:118`), API validation `app/api/user/profile/route.ts:14-15`, opt-in UI `components/settings/reminder-settings.tsx`; `sendReminderEmail` via Resend `lib/email.ts:104-136` |
| 6 | Offline isolation and replay covered by automated Playwright tests | ✓ VERIFIED | `playwright.config.ts` (production standalone, Chromium/Pixel 5, email disabled); `e2e/offline-replay.spec.ts`, `e2e/cross-user-isolation.spec.ts`, `e2e/expired-session.spec.ts`, `e2e/pwa-assets.spec.ts`, `e2e/install-prompt.spec.ts`. Re-ran `npx playwright test`: **8 passed / 0 failed** (33.4s) |

**Score:** 6/6 success criteria verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `app/manifest.ts` | Web app manifest | ✓ VERIFIED | Typed route, all required fields + 3 icons |
| `public/sw.js` | Conservative static-only SW | ✓ VERIFIED | 73 lines; no navigation/API caching |
| `public/offline.html` | Branded offline page | ✓ VERIFIED | Public, no password/login |
| `public/icons/*.png` | 192/512/maskable/apple | ✓ VERIFIED | Correct pixel dimensions |
| `components/pwa/install-prompt.tsx` | Chromium + iOS affordance | ✓ VERIFIED | Per-user dismissal, standalone suppression |
| `components/pwa/register-service-worker.tsx` | Production-only registration | ✓ VERIFIED | Scope `/`, `updateViaCache: none` |
| `prisma/schema.prisma` | clientMutationId unique + reminder tables | ✓ VERIFIED | Lines 99,105,118-119,124-133 |
| `lib/offline/{types,db,conflict,store,replay}.ts` | Per-user outbox + replay | ✓ VERIFIED | Real IDB + classification |
| `app/api/mood-entries/route.ts` | Idempotent POST | ✓ VERIFIED | 201 create / 200 replay |
| `lib/reminders/{schedule,sweep,scheduler,server}.ts` | Email reminder engine | ✓ VERIFIED | Pure core + server wrapper |
| `instrumentation.ts` | Deployment bootstrap | ✓ VERIFIED | Compiled into standalone output |
| `components/offline/{offline-provider,outbox-banner,conflict-dialog}.tsx` | Offline UI | ✓ VERIFIED | Mounted in `app-layout-client.tsx:21,37,44` |
| `e2e/*.spec.ts` + `playwright.config.ts` | PWA/offline E2E | ✓ VERIFIED | 8/8 pass |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `hooks/use-mood-entry.ts` | `lib/api/mood-entries.ts` | `createMoodEntryOrQueue` + `networkMode:"always"` | WIRED | Lines 40-47 |
| `createMoodEntryOrQueue` | `lib/offline/db.ts` | transient-failure enqueue | WIRED | `lib/api/mood-entries.ts:106-120` |
| `OfflineProvider` | `replayOutbox` | mount/online/focus/visibility | WIRED | `components/offline/offline-provider.tsx:45-85` |
| `replayOutbox` | `POST /api/mood-entries` | payload.clientMutationId | WIRED | `lib/offline/replay.ts:76-79` |
| `nav-user` sign-out | `clearOfflineDataForUser` | awaited outbox + cache purge | WIRED | `components/nav-user.tsx:55,66` |
| `instrumentation.ts` | `lib/reminders/server.ts` | dynamic import + start | WIRED | Compiled chunk present in standalone |
| `app/(app)/settings/page.tsx` | Reminder + Install cards | JSX | WIRED | Lines 33,35 |
| `proxy.ts` matcher | `/sw.js`, `/offline.html`, manifest, icons | exact alternatives / extension | WIRED | `proxy.ts:84` |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `outbox-banner.tsx` | `pendingCount/authRequired/conflicts` | `useOutboxState` → `listOutbox` → IndexedDB | Yes (E2E observes queued item, auth item, conflicts) | ✓ FLOWING |
| `conflict-dialog.tsx` | `conflicts[0]` | outbox items with `status:"conflict"` | Yes (replay writes conflicts with `existingId`) | ✓ FLOWING |
| `reminder-settings.tsx` | `profile.remindersEnabled/reminderHour` | `GET /api/user/profile` → Prisma | Yes (PUT upserts real profile) | ✓ FLOWING |
| `install-prompt.tsx` | session + capability reads | `authClient.useSession` + UA/display-mode | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Unit suite | `/opt/homebrew/bin/node ./node_modules/tsx/dist/cli.mjs --test tests/*.test.ts` | 107 tests, 0 fail (exit 0) | ✓ PASS |
| Typecheck | `/opt/homebrew/bin/node ./node_modules/typescript/bin/tsc --noEmit` | exit 0 | ✓ PASS |
| Production build | `npm run build` | exit 0, 8m21s; `/manifest.webmanifest` static | ✓ PASS |
| Scheduler ships | grep standalone chunks | scheduler code present; runtime log `Reminder scheduler disabled: REMINDER_SCHEDULER=off` | ✓ PASS |
| Offline + isolation E2E | `npx playwright test` (standalone server on :3100, disposable `moodscaparr_e2e` DB) | **8 passed**, 0 failed (33.4s) | ✓ PASS |

### Probe Execution

Not applicable — no probe scripts declared or present for this phase.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| PWA-01 | 12-01, 12-05 | Manifest, icons, install prompt, iOS A2HS guide | ✓ SATISFIED | Manifest + icons + prompt + iOS spec pass |
| PWA-02 | 12-01, 12-05 | SW static + offline only, never HTML/API | ✓ SATISFIED | `public/sw.js` + cache-purity E2E |
| PWA-03 | 12-02, 12-03, 12-06 | Per-user outbox, client mutation id, idempotent replay | ✓ SATISFIED | Schema unique, POST replay, replay E2E |
| PWA-04 | 12-03, 12-06 | Replace/keep/discard, no field merge | ✓ SATISFIED | Planner + dialog |
| PWA-05 | 12-06 | Clear queue/cache/subscription on logout/switch | ✓ SATISFIED | Awaited outbox + non-static cache wipe on sign-out/account deletion; cross-user purge on mount. No web-push subscription exists (deferred by context), so there is nothing further to clear |
| PWA-06 | 12-02, 12-04 | Scheduler runs in deployment, timezone/DST, email first | ✓ SATISFIED | Instrumentation compiled and observed running; DST unit tests; opt-in default off |
| PWA-07 | 12-05 | Playwright offline replay, cross-user isolation, expired session | ✓ SATISFIED | 8/8 pass, 3 targeted specs among them |

No ORPHANED requirements: REQUIREMENTS.md maps PWA-01..07 to this phase and every ID appears in at least one plan's `requirements`.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `lib/offline/store.ts` | 35-38 | `syncing` state is never written | ℹ️ Info | Banner "Syncing…" branch is dormant; pending/auth/conflict paths are live and tested. No functional gap |
| `lib/offline/replay.ts` | 67-74 | Duplicate detection scans the latest 50 entries only (`fetchMoodEntries` caps at 50) | ℹ️ Info | An identical queued payload older than 50 entries may not be flagged as a conflict; idempotency still prevents retry duplicates. Does not violate SC4 |
| `lib/reminders/sweep.ts` | `isReminderDue` uses `localHour >= reminderHour` | Design choice | ℹ️ Info | Fires on the next 5-min tick within the local day; `(userId, localDate)` claim prevents repeats. DST tests pass |

No `TBD`/`FIXME`/`XXX`, no placeholder/coming-soon text, and no empty handlers in the phase's files.

### Human Verification Required

1. **Chromium/Edge/Android install prompt**
   **Test:** Open the production app in Chrome/Edge/Android with HTTPS (or localhost), sign in, and look for the install affordance.
   **Expected:** Install prompt appears and installing opens standalone at `/dashboard`.
   **Why human:** `beforeinstallprompt`/installability is a browser decision that headless Playwright does not exercise.

2. **iOS Add to Home Screen**
   **Test:** Open in iOS Safari, follow Share → Add to Home Screen, launch the installed icon.
   **Expected:** Guide is visible in-app; installed app opens standalone with the apple-touch icon.
   **Why human:** Requires real Safari/iOS; the spec simulates UA/display-mode.

3. **One real reminder email**
   **Test:** Set `RESEND_API_KEY`/`EMAIL_FROM`, enable reminders for a test user in a timezone whose reminder hour has passed, and wait one 5-minute tick.
   **Expected:** Exactly one email for that local day; none after a log or on a second tick.
   **Why human:** External delivery/inbox receipt cannot be asserted from the repo.

### Gaps Summary

No code gaps. Every roadmap success criterion and every PWA-01..07 requirement is implemented, wired, and covered by passing automated checks. Verification commands were re-run in the repository: 107/107 unit tests, `tsc --noEmit` clean, production build clean, and the Playwright suite 8/8 against a disposable `moodscaparr_e2e` database (only `e2e+…@example.test` users created and removed). The three items above are real-device/external-service confirmations, not missing implementation.

---

_Verified: 2026-12-06T04:05:00Z_
_Verifier: the agent (gsd-verifier)_

## VERIFICATION COMPLETE
