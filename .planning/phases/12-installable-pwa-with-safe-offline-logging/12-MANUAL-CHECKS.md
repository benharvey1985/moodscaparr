# Phase 12 — Manual Checks Register

Checks that automated tests cannot prove (real hardware, real browser install
prompts, real email delivery). Run before shipping to users; record the result
and date. Automated coverage lives in `12-VERIFICATION.md`, `12-SECURITY.md`,
and `e2e/`.

## How to record

Set `Status` to `PASS`, `FAIL`, or `BLOCKED`, add the date and who ran it, and
file an issue for any `FAIL` with the observed behavior.

| ID | Check | Where / how | Expected | Status | Date | Notes |
|----|-------|-------------|----------|--------|------|-------|
| MC-01 | Android install prompt | Chrome on Android, open the app, wait for install affordance or use the Settings → Install card | `beforeinstallprompt` shows an install action; installing adds a standalone icon | TODO | - | |
| MC-02 | iOS Add to Home Screen | Safari on iOS, open the app, Settings → Install card | Guide shows Share → Add to Home Screen; launching from the icon opens standalone (no Safari chrome) | TODO | - | |
| MC-03 | Installed app offline launch | Installed PWA, airplane mode, open the app | Branded offline page renders; no authenticated page or API response is served from cache | TODO | - | |
| MC-04 | Offline log replay | Installed PWA, go offline, save one mood log, reconnect | Exactly one log appears; refreshing does not duplicate it | TODO | - | |
| MC-05 | Reminder email delivery | Settings, enable reminders, set the hour to the next hour, keep the app deployed with `RESEND_API_KEY` set | Exactly one reminder email arrives for that day; disabling reminders stops it | TODO | - | |
| MC-06 | Cross-account on device | Sign in as A, queue an offline log, sign out, sign in as B | B never sees A's queued item, count, or conflict; A's item replays only after A signs back in | TODO | - | |
| MC-07 | Expired session on device | Queue offline, invalidate the session server-side, reconnect, then sign in again | "Session expired" banner shows; the queued log is retained and replays once after sign-in | TODO | - | |
| MC-08 | Service-worker update | Deploy a new build while the installed app is open, then relaunch | New assets load; no stale cached HTML; old caches are purged | TODO | - | |

## Accepted residual risks (no manual check required)

Tracked so they are not rediscovered as surprises:

- `clientMutationId` is returned by GET endpoints for the owning user (F-01, LOW).
- PUT silently strips `clientMutationId` instead of rejecting it (F-02, LOW).
- Reminder scheduler logs a raw top-level error object (F-04, LOW).
- Playwright falls back to `DATABASE_URL` when `TEST_DATABASE_URL` is unset; cleanup is still `e2e+…@example.test`-scoped (F-05, LOW).
- Replay duplicate detection scans only the latest 50 entries; idempotency still prevents duplicate creates.
- No `ReminderDelivery` retention policy and no unsubscribe link (INFO); add before public launch if reminder volume grows.

## When to re-run

- Before each production deploy that changes the service worker, manifest, or offline replay.
- After any change to sign-out/session cleanup.
- After changing reminder scheduling or email templates.

---

*Phase: 12-installable-pwa-with-safe-offline-logging*
*Created: 2026-12-06*
