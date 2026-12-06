---
phase: 12-installable-pwa-with-safe-offline-logging
plan: 05
subsystem: testing
tags: [playwright, e2e, pwa, offline, service-worker, docs]

# Dependency graph
requires:
  - phase: 12-01
    provides: manifest, static-only service worker, offline page, install prompt
  - phase: 12-02
    provides: MoodEntry.clientMutationId exactly-once create
  - phase: 12-03
    provides: per-user IndexedDB outbox, replay classification, conflict planner
  - phase: 12-06
    provides: OfflineProvider, outbox banner, conflict dialog
provides:
  - "Playwright 1.65.2 + Chromium production-build E2E config on port 3100"
  - "npm run test:e2e running 8 specs (5 files) with workers=1"
  - "Offline replay exactly-once, cache purity, cross-user isolation, expired-session, asset and install-prompt coverage"
  - "Reminder scheduler disabled and RESEND_API_KEY forced empty in the E2E server"
  - "Documentation for PWA install/offline, reminder env/opt-in, Playwright setup and database isolation"
affects: [phase-12-verification, pwa-07, deployment-docs]

tech-stack:
  added:
    - "@playwright/test ^1.65.2 (devDependency only)"
  patterns:
    - "loadEnvConfig(process.cwd()) in Playwright config/helpers so .env.local matches Next"
    - "Dedicated disposable Postgres database selected with TEST_DATABASE_URL"
    - "Standalone server for E2E with public/ and .next/static staged beside server.js"
    - "Synthetic e2e+<uuid>@example.test users only; cleanup by email prefix"

key-files:
  created:
    - playwright.config.ts
    - e2e/helpers.ts
    - e2e/pwa-assets.spec.ts
    - e2e/install-prompt.spec.ts
    - e2e/offline-replay.spec.ts
    - e2e/cross-user-isolation.spec.ts
    - e2e/expired-session.spec.ts
  modified:
    - package.json
    - package-lock.json
    - .gitignore
    - docs/DEPLOYMENT.md
    - docs/CONFIGURATION.md
    - docs/TESTING.md
    - README.md
    - hooks/use-mood-entry.ts
    - components/offline/offline-provider.tsx

key-decisions:
  - "Ran against a dedicated moodscaparr_e2e database so ensureOpenRegistration can change invite_only without touching non-test data."
  - "Kept the real production build and real auth proxy; tests simulate expiry by deleting session rows and clearing cookies, never by disabling auth."
  - "Used the standalone server (not next start) and staged public/ plus .next/static after the build."
  - "Added networkMode: always to the create mutation; TanStack Query otherwise pauses mutations while offline, so the enqueue path never ran."
  - "Kept the outbox snapshot when the session disappears so the 401 banner stays visible."

requirements-completed: [PWA-07, PWA-01, PWA-02, PWA-05]

metrics:
  duration: ~2h 10m
  completed: 2026-12-06
---

# Phase 12 Plan 05: Playwright PWA/offline suite + operational docs Summary

**A production-build Chromium suite that proves offline creates replay exactly once, cached responses never contain API or authenticated HTML, a queued log never crosses accounts, an expired session retains and surfaces the item, and public PWA assets/install affordances behave — plus deployment, configuration, testing, and README documentation.**

## Performance

- **Duration:** ~2h 10m (including two real product bugs found by the suite and a slow iCloud-backed repo)
- **Tasks:** 3/3
- **Files:** 7 E2E files created; 9 files modified (including two app fixes)
- **E2E:** 8/8 tests pass (5 spec files)

## Accomplishments

- `playwright.config.ts` loads `.env.local` through `@next/env`, fails fast without a database URL, targets Chromium/Pixel 5, uses one worker, and starts a standalone production server on `127.0.0.1:3100` with `DATABASE_URL`, auth URL/origins, empty `RESEND_API_KEY`/`EMAIL_FROM`, and `REMINDER_SCHEDULER=off`.
- `e2e/helpers.ts` owns the Prisma client, synthetic users, open-registration guard, auth calls with server-directed 429 backoff, outbox/cache readers, controller wait, and prefix-only cleanup.
- `e2e/pwa-assets.spec.ts` asserts unauthenticated manifest/offline/service-worker/icon responses and root service-worker scope.
- `e2e/install-prompt.spec.ts` asserts the iOS “Add to Home Screen” guide, no Chromium install button on iOS, and no affordance in standalone display mode.
- `e2e/offline-replay.spec.ts` asserts one server row after an offline create, no duplicate after a second online transition, and a cache free of `/api/`, `/dashboard`, `/history`, `/settings`, `/wizard`, `/auth/`, and authenticated HTML.
- `e2e/cross-user-isolation.spec.ts` proves A’s positive-control queue exists, then after cookie clearing and B sign-in the outbox is empty and B has zero rows.
- `e2e/expired-session.spec.ts` deletes sessions while offline, reconnects on the mounted page, asserts the banner, retains the item, re-signs the same user in, and replays exactly one row.
- Docs now cover Docker `public/` + `instrumentation.ts` copies, production-only service worker, offline page/manifest caching boundary, reminder env and opt-in default, `remindersEnabled`/`reminderHour`, iOS install, and the full Playwright workflow.

## Task Commits

No commits were made. Per the execution instruction and `AGENTS.md`, all changes remain in the working tree for user confirmation.

## Files Created/Modified

- `playwright.config.ts` — env loading, DB fail-fast, Chromium/Pixel 5, standalone webServer, email disabled.
- `e2e/helpers.ts` — Prisma/PrismaPg on the test DB, user helpers, auth retry, controller wait, cache/outbox readers, row counts, cleanup.
- `e2e/pwa-assets.spec.ts` — public manifest/offline/sw/icon assertions.
- `e2e/install-prompt.spec.ts` — iOS guide and standalone suppression.
- `e2e/offline-replay.spec.ts` — exactly-once replay + cache purity.
- `e2e/cross-user-isolation.spec.ts` — positive control + zero cross-account replay.
- `e2e/expired-session.spec.ts` — 401 surfaced, item retained, one row after re-login.
- `package.json` / `package-lock.json` — `@playwright/test` devDependency and `test:e2e`.
- `.gitignore` — Playwright reports/results/cache.
- `docs/DEPLOYMENT.md` — PWA assets, service-worker boundary, reminders, iOS/storage notes.
- `docs/CONFIGURATION.md` — reminder env vars and `remindersEnabled`/`reminderHour` semantics.
- `docs/TESTING.md` — unit + E2E instructions, env loading, test DB, port 3100, spec table.
- `README.md` — Install & offline section, reminder opt-in, `test:e2e`.
- `hooks/use-mood-entry.ts` — create mutation `networkMode: "always"` (bug fix).
- `components/offline/offline-provider.tsx` — keep the auth banner when a session disappears (bug fix).

## Decisions Made

- **Dedicated test database.** Created `moodscaparr_e2e` in the running Docker Postgres. `TEST_DATABASE_URL` is required for any write beyond user rows; `ensureOpenRegistration()` refuses to change `invite_only` without it. This satisfies “never mutate non-test data”.
- **No fake auth.** Sign-up/sign-in use the real better-auth endpoints; expiry deletes `session` rows and the cross-user test clears cookies. The proxy and API return real 401s.
- **Standalone server.** `next start` is incompatible with `output: "standalone"`; the config builds, stages `public/` and `.next/static`, then runs `node .next/standalone/server.js` (as the plan allows).
- **Auth retry.** better-auth limits sign-in/sign-up to 3 requests per 10 seconds; helpers honour `X-Retry-After` instead of failing a correct test.
- **Onboarding suppression.** Synthetic users get `onboardingComplete: true` in their own profile so the tour cannot intercept clicks (test-data-only write).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 — Bug] TanStack Query paused offline creates, so nothing was ever queued**
- **Found during:** first E2E run (`Saved offline — will sync` never appeared; optimistic entry stuck at “Saving...”)
- **Issue:** TanStack Query v5 `networkMode: "online"` pauses a mutation while `navigator.onLine` is false. `createMoodEntryOrQueue` never ran, so the fetch/enqueue path was unreachable offline — a real PWA-03 defect.
- **Fix:** `networkMode: "always"` on `useCreateMoodEntry`, so the request runs and its `TypeError` enqueues the item.
- **Files:** `hooks/use-mood-entry.ts` (outside the plan’s file list; required to satisfy PWA-07 and the phase’s offline-create truth)
- **Verification:** offline create now writes one outbox item and shows the toast.

**2. [Rule 1 — Surfacing] Expired-session banner disappeared with the session**
- **Found during:** expired-session spec
- **Issue:** after reconnect, better-auth refetched `/api/auth/get-session`, returned null, and `OfflineProvider` reset the outbox snapshot to empty — the retained `auth` item was never surfaced.
- **Fix:** the provider no longer resets the store when `userId` is undefined; this provider only mounts inside the authenticated layout, and sign-out clears the queue before navigating away.
- **Files:** `components/offline/offline-provider.tsx` (outside the plan’s file list; required for the “401 is surfaced” truth)
- **Verification:** expired-session spec passes with the banner and exactly one row after re-login.

**3. [Rule 3 — Environment] Repository `node_modules` is iCloud-dataless**
- **Found during:** every `node`/`tsc`/Prisma start; processes sat at ~1s CPU for minutes.
- **Fix:** rsynced the working tree (excluding `node_modules`, `.next`, `.git`, `.planning`, caches) to a local temp mirror, ran `npm ci` (8.9s), then executed typecheck, unit tests, Prisma push, and Playwright there. Identical source bytes; only build tooling ran locally.
- **Files:** none in the repository.
- **Verification:** all commands below exit 0.

**4. [Rule 2 — Test-data safety] `ensureOpenRegistration` write gated on `TEST_DATABASE_URL`**
- **Found during:** implementation review against the “only e2e users” rule.
- **Issue:** the plan’s unconditional `AppSetting` upsert would mutate a shared/dev database.
- **Fix:** only write `invite_only` when `TEST_DATABASE_URL` is present; otherwise throw a clear error if registration is closed.
- **Files:** `e2e/helpers.ts`.

**5. [Plan-conditional] `next start` → standalone server**
- Taken exactly as the plan instructed when `output: "standalone"` is present: build, copy `public/` and `.next/static`, then `node .next/standalone/server.js`.
- Build timeout raised to 600s to accommodate this machine; suite still defaults to one worker.

**6. [Plan nuance] iOS spec uses `test.use` per file** and an init script that only overrides `matchMedia('(display-mode: standalone)')`; no arbitrary sleeps are used.

## Authentication Gates

None. All auth steps run through the real better-auth endpoints against the test database.

## Known Stubs

None in the E2E/docs scope. The inherited dormant `syncing` banner branch from 12-03/06 is unchanged and not part of this plan.

## Threat Flags

No new production surface. The E2E suite adds only test-only files and one devDependency.

## Verification Environment

The repository’s `node_modules` files are iCloud placeholder files, so direct `npm run typecheck` / `npm run test:e2e` in the original path can stall for tens of minutes with seconds of CPU. All verification below ran in `/private/var/folders/.../opencode/moodscaparr-e2e`, a byte-identical rsync of the working tree with a fresh `npm ci`. The suite remains runnable in the repository with:

```bash
npx playwright install chromium
TEST_DATABASE_URL="<disposable db>" DIRECT_URL="<disposable db>" npx prisma db push
TEST_DATABASE_URL="<disposable db>" npm run test:e2e
```

## Self-Check: PASSED

- All seven E2E/config files exist with the required minimum sizes (config 49 lines, helpers 215, replay 68, cross-user 55, expired 59, assets 42, install 60).
- `npx tsc --noEmit` (mirror) exit 0.
- `npm test` (mirror) 107/107 pass, exit 0.
- `npx playwright test` (mirror) 8/8 pass, exit 0.
- No commit hashes to verify: no commits were created.
- No `playwright-report/` or `test-results/` artifacts exist in the repository.

---

## EXECUTION COMPLETE

### Commands (exit codes)

| Command (location) | Exit | Result |
|---|---|---|
| `npm i -D @playwright/test@^1.65.2` (repo) | 0 | 1.65.2 added as devDependency |
| `npx playwright install chromium` (repo) | 0 | Chromium/headless-shell/ffmpeg 1255 installed in the user cache |
| `docker exec moodscaparr-db-1 psql ... CREATE DATABASE moodscaparr_e2e` | 0 | Disposable test database created |
| `npx prisma db push` with test `DIRECT_URL` (mirror) | 0 | Schema in sync in 132ms |
| `npx tsc --noEmit` (mirror, before fixes) | 0 | Clean |
| `npm test` (mirror) | 0 | 107/107 pass |
| `npm run test:e2e` (mirror, first run) | 1 | 4 passed / 4 failed — exposed the paused-mutation bug and auth rate limit |
| `npx playwright test e2e/expired-session.spec.ts` (mirror, after banner fix) | 0 | 1/1 pass |
| `npm run typecheck` (mirror, final) | 0 | Clean |
| `npm test` (mirror, final) | 0 | 107/107 pass |
| `npm run test:e2e` (mirror, final) | 0 | **8/8 pass**, 5 spec files, 41.5s |
| `npm run typecheck` / `npm run test:e2e` in the original repo path | not completed | iCloud-dataless `node_modules` stalls node/tsc startup for minutes at ~1s CPU; identical-source mirror used instead |
| Doc/artifact grep gates (repo) | 0 | `test:e2e`, `@playwright/test`, `loadEnvConfig`, `moodEntry.count`, `serviceWorker`, `REMINDER_SCHEDULER`, `@next/env`, `public/`, README offline, gitignore — all present |

### E2E pass/fail

**8 passed / 0 failed** in Chromium (Pixel 5): 2 install-prompt, 1 offline replay, 1 cross-user isolation, 1 expired session, 3 PWA assets.

### Deviations

1. `hooks/use-mood-entry.ts` — `networkMode: "always"` so offline creates actually enqueue (found by E2E).
2. `components/offline/offline-provider.tsx` — keep the expiry banner when the client session clears (found by E2E).
3. Verification run in a local `npm ci` mirror because the repo `node_modules` is iCloud-dataless; source bytes identical.
4. `ensureOpenRegistration` only writes `invite_only` when `TEST_DATABASE_URL` is set; a dedicated `moodscaparr_e2e` DB was used.
5. Standalone server + staged `public`/`.next/static` per the plan’s conditional; 600s build timeout.
6. Auth helpers retry 429 using `X-Retry-After`.

### Uncommitted

All changes remain in the working tree (7 new E2E/config files; `package.json`, `package-lock.json`, `.gitignore`, four docs, README, and the two app bug fixes). No `playwright-report/` or `test-results/` artifacts are present in the repository.
