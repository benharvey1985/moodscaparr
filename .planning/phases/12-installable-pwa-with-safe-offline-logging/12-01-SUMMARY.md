---
phase: 12-installable-pwa-with-safe-offline-logging
plan: 01
subsystem: ui/infra
tags: [pwa, service-worker, manifest, nextjs, offline]

# Dependency graph
requires:
  - phase: 11
    provides: multiple same-day mood logs supported (outbox must preserve duplicates)
provides:
  - "/manifest.webmanifest via app/manifest.ts, auto-linked by Next"
  - "Generated 192/512/maskable/apple-touch PNG icons"
  - "Public /offline.html and /sw.js excluded from the auth proxy"
  - "Static-only service worker (cache-first for /_next/static/* and /icons/*; network-only for navigations, /api/*, manifest)"
  - "Production-only service worker registration in the root layout"
  - "Chromium install prompt + iOS Add-to-Home-Screen guide (app shell) and a Settings install card"
  - "Per-user pwa-install-dismissed:<userId> key registered in SCOPED_USER_DATA_PREFIXES"
  - "Dockerfile runner stage copies public/ so PWA assets exist in production"
affects: [12-02, 12-03, 12-04, 12-05, 12-06, offline-outbox, settings]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Next metadata route for the manifest (no next-pwa plugin)"
    - "Hand-written static-only service worker in public/"
    - "Browser capability reads via useSyncExternalStore instead of effect-driven setState"
    - "User-scoped localStorage keys registered in SCOPED_USER_DATA_PREFIXES"

key-files:
  created:
    - app/manifest.ts
    - public/sw.js
    - public/offline.html
    - public/icons/icon-192.png
    - public/icons/icon-512.png
    - public/icons/maskable-512.png
    - public/icons/apple-touch-icon.png
    - components/pwa/register-service-worker.tsx
    - components/pwa/install-prompt.tsx
    - components/settings/install-app.tsx
  modified:
    - app/layout.tsx
    - proxy.ts
    - next.config.ts
    - Dockerfile
    - components/app-layout-client.tsx
    - app/(app)/settings/page.tsx
    - lib/session-cleanup.ts
    - tests/session-cleanup.test.ts

key-decisions:
  - "Manifest link relies on Next's manifest file-convention auto-emission; no explicit metadata.manifest (avoids a duplicate link)."
  - "Service worker never caches navigations, /api/*, or the manifest; cache-first only for /_next/static/* and /icons/*."
  - "Install dismissal is namespaced by user id and cleared by the existing session-cleanup sweep."
  - "Browser capability detection uses useSyncExternalStore to satisfy react-hooks/set-state-in-effect."

patterns-established:
  - "Static-asset-only SW: response.ok && response.type === 'basic' before cache.put"
  - "Proxy exclusions by exact filename, never broad .html/.js wildcards"

requirements-completed: [PWA-01, PWA-02]

# Metrics
duration: 2h+
completed: 2026-12-05
---

# Phase 12 Plan 01: Installable PWA (manifest, icons, static-only SW) Summary

**Installable PWA tracer slice: metadata-route manifest with generated PNG/maskable/apple icons, a public offline page, a deliberately dumb static-only service worker, production-gated registration, and per-user install affordances reachable without auth.**

## Performance

- **Duration:** ~2h+ (dominated by pathological cold-read latency in this environment)
- **Started:** 2026-12-05T15:46:00Z (approx)
- **Completed:** 2026-12-05
- **Tasks:** 3/3
- **Files modified:** 18 (10 created, 8 modified)

## Accomplishments
- `/manifest.webmanifest` served from `app/manifest.ts` (name/short_name/start_url/scope/standalone/colors + 192, 512, maskable icons) and auto-linked by Next.
- Public `/offline.html`, `/sw.js`, and `/icons/*` bypass the auth proxy via exact matcher alternatives; `/dashboard` still redirects when signed out.
- Service worker caches only the offline page (precache) and runtime `/_next/static/*` + `/icons/*`; navigations fall back to `/offline.html` without ever being cached; `/api/*` and the manifest are untouched.
- `/sw.js` gets explicit Content-Type, `no-store`, `Service-Worker-Allowed: /`, and a strict `default-src 'self'; script-src 'self'` CSP.
- Install prompt renders on Chromium (`beforeinstallprompt`), shows the iOS Share → Add to Home Screen guide, hides when standalone or dismissed; dismissal is per-user and cleared on sign-out/user switch.
- Settings gains an Install App card; Docker runner now copies `public/`.

## Task Commits

No commits were made. Per the execution instruction and `AGENTS.md`, all changes are left in the working tree for user confirmation before committing.

## Files Created/Modified
- `app/manifest.ts` - Typed `MetadataRoute.Manifest` for `/manifest.webmanifest`
- `public/sw.js` - Static-only service worker with versioned cache `moodscaparr-static-v1`
- `public/offline.html` - Self-contained branded offline fallback (no user data)
- `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` - Generated once with `sips` from `public/app-icon.svg`
- `components/pwa/register-service-worker.tsx` - Production-only `navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })`
- `components/pwa/install-prompt.tsx` - Chromium install button, iOS guide, per-user dismissal
- `components/settings/install-app.tsx` - Settings card with install status and iOS instructions
- `app/layout.tsx` - Apple PNG icon, `appleWebApp`, `viewport.themeColor`, mounted `<RegisterServiceWorker />`
- `proxy.ts` - Exact `manifest\.webmanifest`, `offline\.html`, `sw\.js` exclusions
- `next.config.ts` - `/sw.js` header rule (Content-Type, Cache-Control, Service-Worker-Allowed, strict CSP)
- `Dockerfile` - `COPY --from=builder /app/public /app/public`
- `components/app-layout-client.tsx` - Mounts `<InstallPrompt />` above `<main>`
- `app/(app)/settings/page.tsx` - Adds `<InstallApp />` after `<AchievementSummary />`
- `lib/session-cleanup.ts` - Adds `pwa-install-dismissed:` prefix
- `tests/session-cleanup.test.ts` - Per-user dismissal assertions

## Decisions Made
- Omitted explicit `metadata.manifest`: the manifest file convention already emits exactly one `<link rel="manifest">` (verified in Next's metadata discovery source), so adding it would duplicate the tag.
- Kept the global CSP rule untouched and added a second, stricter rule for `/sw.js` as specified.
- Implemented browser capability reads (`isIOS`, standalone, dismissed) with `useSyncExternalStore` after lint rejected synchronous `setState` inside effects.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Lint: `react-hooks/set-state-in-effect` in install prompt/settings card**
- **Found during:** Final lint run
- **Issue:** `setState` called synchronously inside `useEffect` body to detect iOS/standalone/dismissal triggered 3 eslint errors.
- **Fix:** Replaced effect-driven state with `useSyncExternalStore` readers for UA/display-mode and a subscribed localStorage snapshot for dismissal; the `beforeinstallprompt` listener keeps `setState` only inside the event callback.
- **Files modified:** `components/pwa/install-prompt.tsx`, `components/settings/install-app.tsx`
- **Verification:** `npm run lint` exit 0; focused `tsc` exit 0.

**2. [Rule 3 - Blocking] Verify grep escaping mismatch**
- **Found during:** Task 1 verify
- **Issue:** The plan's `grep -qF 'manifest\.webmanifest' proxy.ts` searches for a single backslash, but a correct TS string literal requires `manifest\\.webmanifest`, so the literal check fails on correct code.
- **Fix:** Kept the correct doubled escaping (required for an exact regex dot) and re-ran the same checks with the doubled form; no broad wildcards added.
- **Files modified:** none (verification-only adjustment)
- **Verification:** `grep -qF 'manifest\\.webmanifest' proxy.ts`, `grep -qF 'offline\\.html' proxy.ts`, `grep -qF 'sw\\.js' proxy.ts` all match.

## Issues Encountered
- The environment's default Node (`~/.local/bin/node` v22.23.1) performs cold filesystem reads at ~0.9 s per small file, making `tsc`/`eslint` take hours. Verification runs used `/opt/homebrew/bin/node` (v26.13.1); reads were still cold-slow but completed. This is an environment issue, not a code issue.
- The first `npm run build` was interrupted by a shell wrapper failure; re-run completed successfully.

## Verification Results

| Check | Command | Result |
|-------|---------|--------|
| Manifest module | `npx tsx -e "import m from './app/manifest'..."` | exit 0 (`manifest ok`) |
| SW safety | `node -e` navigation/`cache.put`/cache-name check | exit 0 (`sw ok`) |
| Offline page | `node -e` offline/no-password check | exit 0 (`offline ok`) |
| Docker public copy | `grep -q 'COPY --from=builder /app/public /app/public' Dockerfile` | exit 0 |
| Session cleanup tests | `npx tsx --test tests/session-cleanup.test.ts` | 4 tests, 0 fail, exit 0 |
| Full unit tests | `npm test` | 70 tests, 0 fail, exit 0 |
| Typecheck | `npm run typecheck` | exit 0 (completed before the final lint-driven component rewrite); final code re-validated by `next build` TypeScript phase (exit 0) and a focused `tsc` (exit 0) |
| Lint | `npm run lint` | exit 0 after fixing `react-hooks/set-state-in-effect` |
| Production build | `npm run build` | exit 0; `/manifest.webmanifest` listed as a static route |
| Unauthenticated assets | `curl` against `next start -p 3200` | manifest 200 (+`start_url`), offline 200, sw 200, icon-192 200 |
| SW headers | `curl -I /sw.js` | `Service-Worker-Allowed: /`, `Cache-Control: no-cache, no-store, must-revalidate` |
| Auth still enforced | `curl /dashboard` | 307 |
| Manifest link count | `curl /auth/login` | exactly 1 `<link rel="manifest">`; apple-touch-icon points at `/icons/apple-touch-icon.png` |
| Icon dimensions | `sips -g pixelWidth -g pixelHeight public/icons/*.png` | 192/512/512/180 as specified |

## Self-Check: PASSED
- All created files exist; all task verify commands exit 0.
- No commits were made (working tree left for user confirmation, per instructions).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Manifest/icons/offline page/SW plumbing is ready for 12-02's outbox to rely on.
- The proxy and Docker `public/` fixes are prerequisites for every later PWA plan.
- No commits made; user must review and confirm before committing.

---
*Phase: 12-installable-pwa-with-safe-offline-logging*
*Completed: 2026-12-05*
