---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 07
subsystem: ui
tags: [page-shell, skip-link, accessibility, dashboard, history, loading-skeleton, lucide]

# Dependency graph
requires:
  - phase: 10-product-grade-brand-accessibility-and-correctness-hardening
    provides: warm-journal tokens and Lora/Raleway typography from 10-01
provides:
  - Shared PageShell with 3xl/5xl/6xl widths and display-role h1
  - Root skip link targeting main#main on app and auth routes
  - Dashboard migrated to PageShell with Lucide KPI icons and non-leaking error copy
  - List-shaped HistorySkeleton and history migrated to PageShell
affects:
  - remaining page-migration plans (settings, achievements, analytics, admin, wizard)
  - any future page title or shared gutter work

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "PageShell owns page gutters, max width, title block, and optional action"
    - "Skip link lives first in <body>; every main landmark owns id=main and tabIndex=-1"
    - "Server error details go to console.error only; UI renders fixed friendly copy"
    - "Route loading states use purpose-built skeletons instead of sharing DashboardSkeleton"

key-files:
  created:
    - components/page-shell.tsx
  modified:
    - app/layout.tsx
    - app/auth/layout.tsx
    - components/app-layout-client.tsx
    - app/(app)/dashboard/page.tsx
    - app/(app)/dashboard/error.tsx
    - components/entry-card.tsx
    - app/(app)/history/page.tsx
    - app/(app)/history/error.tsx
    - app/(app)/history/loading.tsx
    - components/history/entry-card.tsx
    - components/history/entry-list.tsx
    - components/history/search-bar.tsx
    - components/history/filter-bar.tsx
    - components/ui/loading-skeleton.tsx

key-decisions:
  - "Skip link is rooted in app/layout.tsx and targets main#main, so app and auth routes share one keyboard bypass"
  - "Auth routes use a real main#main landmark because that layout has no app shell"
  - "PageShell is the single owner of page max-width, gutters, display h1, description, and action"
  - "Dashboard error details are logged with console.error; the UI only shows 'Something went wrong. Try again.'"
  - "History has its own list-shaped HistorySkeleton with the same max-w-5xl shell as the page"

patterns-established:
  - "Pages pass title/description/action to PageShell instead of hand-rolling containers"
  - "Error boundaries and query errors log the real error, never render error.message"
  - "Loading skeletons mirror the page layout they replace"

requirements-completed: [DS-04, DS-05, DS-08, DS-09, A11Y-03, A11Y-04, A11Y-06, A11Y-08, A11Y-10, UX-01, UX-02]

# Metrics
duration: ~30min (estimated)
completed: 2026-12-05
---

# Phase 10 Plan 07: Shared Page Shell and Surface Polish Summary

**One PageShell with display h1 and identical gutters now backs dashboard and history, with a root-level skip link that reaches main#main on both app and auth routes, plus a list-shaped HistorySkeleton and no server error text in the UI**

## Performance

- **Duration:** ~30 min (estimated; start timestamp was not captured)
- **Started:** not recorded
- **Completed:** 2026-12-05T10:43:15Z
- **Tasks:** 3/3
- **Files modified:** 15 (14 modified, 1 created)

## Accomplishments

- Added `PageShell` with `3xl`/`5xl`/`6xl` widths, the `font-heading text-display font-semibold` h1, optional description, and optional action row.
- Added the first-body `Skip to content` link and gave both the app shell and auth layout real `main#main` landmarks with `tabIndex={-1}`.
- Migrated the dashboard to the shell, replaced KPI emoji with Lucide icons, colored only the average mood value, removed the goal emoji, and moved the first-run CTA to a Button with a 44px mobile target.
- Replaced rendered server error text on dashboard and history with `Something went wrong. Try again.` while logging the real errors to the console.
- Added `HistorySkeleton` with header, search row, filter pills, and six list rows; history now uses it instead of the dashboard skeleton.
- Applied the radius/glass cleanup to both entry cards and normalized the history search input to 16px below `md` with `border-input`.

## Task Commits

No commits were created. The user's `AGENTS.md` workflow requires confirmation before committing, and this execution explicitly prohibited `git add` and `git commit`.

1. **Task 1: Create PageShell and add the skip link** — uncommitted
2. **Task 2: Migrate the dashboard to the shell and fix heading, icons, colours, and copy** — uncommitted
3. **Task 3: Add HistorySkeleton and migrate the history page** — uncommitted

## Files Created/Modified

- `components/page-shell.tsx` — Shared page container, title block, action row, and width map.
- `app/layout.tsx` — First-body skip link targeting `#main`.
- `app/auth/layout.tsx` — Auth wrapper is now `main#main` with `tabIndex={-1}` so the skip link works before the app shell exists.
- `components/app-layout-client.tsx` — App `<main>` now has `id="main"` and `tabIndex={-1}`.
- `app/(app)/dashboard/page.tsx` — PageShell, Lucide KPIs, mood-score color helper, fixed error copy with console logging, Button CTA, 300ms/reduced-motion streak bar, goal emoji removed.
- `app/(app)/dashboard/error.tsx` — Button CTA, fixed friendly copy, console logging.
- `components/entry-card.tsx` — `rounded-(--radius-pill)` and solid `bg-card shadow-sm`.
- `app/(app)/history/page.tsx` — PageShell with `maxWidth="5xl"` and `action={<CsvExport />}`, redundant `min-h-11` overrides removed.
- `app/(app)/history/error.tsx` — Button CTAs, fixed friendly copy, console logging.
- `app/(app)/history/loading.tsx` — Renders `HistorySkeleton`.
- `components/history/entry-card.tsx` — Solid `bg-card shadow-sm`, keeps `rounded-xl` and left border.
- `components/history/entry-list.tsx` — Fixed error copy and console logging.
- `components/history/search-bar.tsx` — `text-base md:text-sm` and `border-input`.
- `components/history/filter-bar.tsx` — `role="group"` with existing aria-label.
- `components/ui/loading-skeleton.tsx` — Valid radius utility, `HistorySkeleton`, DashboardSkeleton widened to match the shell.

## Decisions Made

- Scoped the skip link to a single root implementation and added the missing auth `main#main` rather than branching the link by route group.
- Kept mood emoji on the dashboard because the UI spec allows emoji as mood data; all non-mood emoji were removed.
- Used the existing Button component for both error-page actions so the secondary CTA also meets mobile touch targets.
- Removed the goal-reached emoji rather than adding a PartyPopper import.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Auth routes had no `main#main` for the root skip link**
- **Found during:** Task 1 (Create PageShell and add the skip link)
- **Issue:** The root skip link now exists on every route, but `app/auth/layout.tsx` rendered a plain `div` with no `main` landmark.
- **Fix:** Converted the auth layout wrapper to `main` and added `id="main"` plus `tabIndex={-1}`.
- **Files modified:** `app/auth/layout.tsx`
- **Verification:** `grep` confirms `id="main"` and `tabIndex` in the auth layout; typecheck passes.
- **Committed in:** uncommitted (per override)

**2. [Rule 2 - Missing Critical] Secondary error CTA still missed the mobile touch target**
- **Found during:** Tasks 2 and 3
- **Issue:** The plan called out replacing the hand-rolled primary button, but the adjacent `Go Home` Link had the same `h-8` class and no 44px mobile target.
- **Fix:** Converted `Go Home` to `<Button variant="outline" render={<Link ... />} />` in both error pages.
- **Files modified:** `app/(app)/dashboard/error.tsx`, `app/(app)/history/error.tsx`
- **Verification:** Typecheck and scoped ESLint pass.
- **Committed in:** uncommitted (per override)

---

**Total deviations:** 2 auto-fixed (2 × Rule 2)
**Impact on plan:** Both keep the root skip link functional and the error actions touch-safe; no architectural change or scope expansion.

## Issues Encountered

- None during implementation. The repository already had unrelated working-tree modifications; only the files listed above belong to this plan.

## User Setup Required

None - no external service configuration required.

## Verification

- Task 1 acceptance: PASS — PageShell exists, skip link is first in body, app and auth mains have `id="main"`/`tabIndex={-1}`, title classes are exact.
- Task 2 acceptance: PASS — PageShell used, no `duration-500`, no non-mood emoji, no rendered query/server error messages, entry-card radius/glass cleaned.
- Task 3 acceptance: PASS — `HistorySkeleton` used by history loading, PageShell `maxWidth="5xl"`, `role="group"` on filters, no `error?.message` in entry-list, entry-card cleaned.
- `rm -rf .next && npm run typecheck`: exit 0.
- `npm test`: exit 0, 57/57 pass.
- `npm run lint`: exit 0.
- Scoped `npx eslint` on all changed files: exit 0.
- `git diff --check` on plan files: exit 0.
- Manual browser checks from the plan (Tab to skip link, iOS 375px zoom, forced API error) were not performed in this non-interactive execution.

## Known Stubs

None - the changes wire real PageShell, skeleton, error, and accessibility behavior; no placeholder data paths were introduced.

## Threat Flags

None - the changes reduce error-detail exposure and add no new network, auth, or file-access surface.

## Next Phase Readiness

- `PageShell` is ready for the remaining page-migration plans (settings, achievements, analytics, admin, wizard).
- The root skip link now works on auth routes as well as app routes.
- Working tree remains uncommitted by design for user confirmation.

## Self-Check: PASSED

- `components/page-shell.tsx` exists and exports `PageShell` — FOUND.
- `app/layout.tsx` contains `Skip to content` — FOUND.
- `components/app-layout-client.tsx` and `app/auth/layout.tsx` contain `id="main"` — FOUND.
- Task verification commands — PASS (3/3).
- `rm -rf .next && npm run typecheck` — exit 0.
- `npm test` — exit 0 (57/57).
- `npm run lint` — exit 0.
- No commits created by design (explicit override).

---
*Phase: 10-product-grade-brand-accessibility-and-correctness-hardening*
*Completed: 2026-12-05*
