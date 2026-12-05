---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 11
subsystem: ui
tags: [error-handling, accessibility, next-app-router, base-ui, brand]

# Dependency graph
requires:
  - phase: 10-product-grade-brand-accessibility-and-correctness-hardening
    provides: "10-01 brand tokens + 10-04 Button sizing (44px touch targets below lg)"
provides:
  - "Route, global, and ErrorBoundary fallbacks render fixed product copy with no error.message"
  - "Recovery actions use the shared Button (44px on mobile) with componentDidCatch-only logging"
affects: [dashboard, history, any surface wrapping ErrorBoundary or relying on app/error.tsx]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Error UI: fixed copy in render, real error to console only (useEffect / componentDidCatch)"
    - "Global error: inline brand hex palette because root layout CSS is unavailable"

key-files:
  created: []
  modified:
    - app/error.tsx
    - app/global-error.tsx
    - components/ui/error-boundary.tsx

key-decisions:
  - "Global error keeps inline styles with brand hex values (#FFFBEB, #1C1917, #57534E, #92400E) since Tailwind is not loaded"
  - "ErrorBoundary home control uses Button render={<Link/>}; class-component architecture and fallback prop unchanged"

patterns-established:
  - "No raw error text in any user-visible fallback; log once via useEffect/componentDidCatch"

requirements-completed: [UX-02, A11Y-04]

# Metrics
duration: 8min
completed: 2026-12-05
---

# Phase 10 Plan 11: Route and Boundary Error Surfaces Summary

**All three error fallbacks now show `Something went wrong. Try again.` with 44px shared Button recovery, logging the real error only to the console.**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-12-05T10:32:00Z (approx)
- **Completed:** 2026-12-05T10:40:07Z
- **Tasks:** 2/2
- **Files modified:** 3

## Accomplishments
- `app/error.tsx`: raw `error.message` replaced with fixed copy; one-shot `console.error(error)` in `useEffect`; hand-rolled 32px button replaced with `<Button onClick={reset}>Try again</Button>`; destructive card + heading kept.
- `app/global-error.tsx`: inline-styles structure kept, palette moved to brand hex, raw message replaced with fixed copy, `console.error` in effect, retry padding raised to `12px 20px` (≥44px tall).
- `components/ui/error-boundary.tsx`: fallback renders fixed copy; retry is `<Button>`; home is `<Button variant="outline" render={<Link href="/dashboard" />}>Go home</Button>`; `componentDidCatch` logging and `onError` callback untouched; caller `fallback` still wins.

## Task Commits

None — commits intentionally skipped per AGENTS.md (user confirmation required before commit) and the orchestrator override.

1. **Task 1: Replace raw errors and hand-rolled buttons in route error screens** — uncommitted (`app/error.tsx`, `app/global-error.tsx`)
2. **Task 2: Sanitise the ErrorBoundary fallback** — uncommitted (`components/ui/error-boundary.tsx`)

## Files Changed

| File | Change |
|------|--------|
| `app/error.tsx` | Fixed copy, `useEffect` console logging, shared `Button` |
| `app/global-error.tsx` | Fixed copy, effect logging, brand inline palette, 44px target |
| `components/ui/error-boundary.tsx` | Fixed copy, `Button` retry + `Button render={<Link/>}` home |

## Verification

| Command | Exit code | Result |
|---------|-----------|--------|
| `! grep -q "error?.message" app/error.tsx app/global-error.tsx` | 0 | no raw message |
| `grep -q "Button" app/error.tsx` | 0 | shared Button present |
| `! grep -q "error?.message" components/ui/error-boundary.tsx` | 0 | no raw message |
| `grep -q "Button" components/ui/error-boundary.tsx` | 0 | shared Button present |
| `rm -rf .next && npm run typecheck` | 0 | clean |
| `npm run lint` | 0 | clean |
| `npm test` | 0 | 57 pass / 0 fail |

Manual check (throw a client error, inspect copy and 375px retry target) not run — no browser session in this executor context; code path is the same Button used elsewhere in the app.

## Decisions Made
- Global error heading changed from "Critical error" to `Something went wrong` so the page matches the Copy Contract; inline styles and html/body structure preserved.
- Paragraph carries the full Copy Contract string `Something went wrong. Try again.` per plan action, alongside the existing heading.

## Deviations from Plan

None affecting scope. Parallel-work note: plan 10-07 owns dashboard/history error files; only the three files listed above were modified.

## Issues Encountered

None.

## Self-Check

- [x] `app/error.tsx` exists, no `error.message`, uses `Button`
- [x] `app/global-error.tsx` exists, no `error.message`, inline brand hex
- [x] `components/ui/error-boundary.tsx` exists, no `error.message`, uses `Button`
- [x] typecheck, lint, tests pass
- [ ] Commits — deliberately skipped (AGENTS.md confirmation gate)

## Self-Check: PASSED (commits pending user confirmation)

## Next Phase Readiness

Plan 10-11 is code-complete and verified; needs a human-confirmed commit. No blockers for other wave-2 plans.
