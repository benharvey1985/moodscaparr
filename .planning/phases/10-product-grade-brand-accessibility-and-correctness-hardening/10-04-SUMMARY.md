---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 04
subsystem: ui
tags: [tailwind, shadcn, base-ui, accessibility, toast, focus-ring, soft-ui]

# Dependency graph
requires:
  - phase: 10-product-grade-brand-accessibility-and-correctness-hardening
    provides: brand tokens (--ring, --success, --destructive, --input) from 10-01
provides:
  - Solid Soft-UI Card/CardFooter surfaces with soft elevation
  - Full-opacity brand focus rings on shared controls and swept interactive components
  - 44px / 16px Select, Textarea, and wizard date input on mobile
  - Persistent, announced, pausable error toasts
affects: [all pages consuming Card/Button/Input/Select/Textarea/toast]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Timer registry in a ref Map for pausable toast auto-dismiss"
    - "Variant-aware toast role (alert vs status) with aria-atomic"

key-files:
  created:
    - .planning/phases/10-product-grade-brand-accessibility-and-correctness-hardening/deferred-items.md
  modified:
    - components/ui/card.tsx
    - components/ui/button.tsx
    - components/ui/input.tsx
    - components/ui/select.tsx
    - components/ui/textarea.tsx
    - components/ui/toast.tsx
    - components/ui/toaster.tsx
    - components/mobile-bottom-nav.tsx
    - components/feedback/fab-button.tsx
    - components/feedback/feedback-dialog.tsx
    - components/feedback/feedback-history.tsx
    - components/settings/achievement-summary.tsx
    - components/wizard/step-mood-picker.tsx

key-decisions:
  - "Cards use bg-card + border-border + shadow-sm; blur stays reserved for nav chrome"
  - "Error toasts persist until dismissed (no timer); default/success auto-dismiss at 4s"
  - "Wizard date input also moved to text-base md:text-sm to satisfy A11Y-10 for an owned file"

patterns-established:
  - "Pause/resume toast timers via onMouseEnter/onMouseLeave/onFocus/onBlur handlers passed from Toaster"

requirements-completed: [DS-05, DS-06, A11Y-01, A11Y-02, A11Y-07, A11Y-10, A11Y-12]

# Metrics
duration: 33min
completed: 2026-12-05
---

# Phase 10 Plan 04: Shared UI Primitives Summary

**Cards converted to solid Soft-UI surfaces, controls given full-opacity brand focus rings and mobile-safe sizing, and error toasts made persistent/announced/pausable via a ref timer registry**

## Performance

- **Duration:** ~33 min
- **Started:** 2026-12-05T09:57Z (approx)
- **Completed:** 2026-12-05T10:30Z
- **Tasks:** 3/3
- **Files modified:** 13

## Accomplishments
- `Card`/`CardFooter` no longer use `bg-glass`/`backdrop-blur`; both render solid `bg-card` with `border-border` and `shadow-sm` (`dark:shadow-black/40`), footer uses `bg-muted/40`.
- All four form primitives and six swept interactive components use `focus-visible:ring-ring` at full opacity; `button` `sm` size now uses `text-sm`.
- `Select` gained `max-lg:h-11 text-base` (keeps `md:text-sm`); `Textarea` gained `text-base md:text-sm` and `min-h-[80px]`.
- Toast variants now use semantic tokens (`bg-success/...`, `bg-destructive/...`); error toasts carry `role="alert"` + `aria-atomic`, never auto-dismiss, and pause their timer on hover/focus with all timers cleared on unmount.

## Task Commits

No commits were created. The user's `AGENTS.md` bug-fix workflow requires confirmation before committing, and the invoking session explicitly overrode the GSD commit protocol: all edits are left uncommitted for user review.

1. **Task 1: Convert card surfaces to Soft UI elevation** — uncommitted
2. **Task 2: Fix control focus rings and mobile sizing** — uncommitted
3. **Task 3: Make error toasts persistent, announced, and pausable** — uncommitted

## Files Created/Modified
- `components/ui/card.tsx` - solid card/footer surfaces, soft elevation
- `components/ui/button.tsx` - full-opacity ring, `sm` text size
- `components/ui/input.tsx` - full-opacity ring
- `components/ui/select.tsx` - full-opacity ring, `max-lg:h-11 text-base`
- `components/ui/textarea.tsx` - full-opacity ring, `text-base md:text-sm`, `min-h-[80px]`
- `components/ui/toast.tsx` - semantic variant tokens, role/aria-atomic, pause/resume handlers
- `components/ui/toaster.tsx` - timer registry, pause/resume, unmount cleanup
- `components/mobile-bottom-nav.tsx` - full-opacity ring
- `components/feedback/fab-button.tsx` - full-opacity ring
- `components/feedback/feedback-dialog.tsx` - full-opacity ring on tab buttons
- `components/feedback/feedback-history.tsx` - full-opacity ring on external link
- `components/settings/achievement-summary.tsx` - full-opacity ring on link
- `components/wizard/step-mood-picker.tsx` - full-opacity rings, date input `text-base md:text-sm`
- `.planning/.../deferred-items.md` - unrelated typecheck failure recorded

## Decisions Made
- Kept toast positioning classes untouched, as instructed.
- Used `role="status"` for non-error toasts (per plan) inside the existing `aria-live="polite"` region.
- Left `badge.tsx` and `globals.css` untouched (other plan owns tokens).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] Wizard date input upgraded to 16px on mobile**
- **Found during:** Task 2
- **Issue:** `A11Y-10` requires the wizard input to use 16px text on mobile to prevent iOS focus-zoom; `audit-uiux.md` S14 names `step-mood-picker.tsx:99`. The task action only spelled out select/textarea/input, but the file is in this plan's ownership.
- **Fix:** Changed the raw date `<input>` from `text-sm` to `text-base md:text-sm` while applying the focus-ring change.
- **Files modified:** `components/wizard/step-mood-picker.tsx`
- **Verification:** grep sweep passes; typecheck shows no error in this file.
- **Committed in:** uncommitted (per override)

**2. [Rule 2 - Missing critical functionality] Textarea min height raised**
- **Found during:** Task 2
- **Issue:** Plan allowed raising `min-h-[60px]` to `min-h-[80px]` when layout permits; both usages are `rows={4}`+ stacked forms in `step-reflection.tsx` and `feedback-dialog.tsx`, so taller minimum cannot overlap siblings.
- **Fix:** `min-h-[80px]`.
- **Files modified:** `components/ui/textarea.tsx`
- **Verification:** tests and grep checks pass.
- **Committed in:** uncommitted (per override)

---

**Total deviations:** 2 auto-fixed (2 × Rule 2)
**Impact on plan:** Both are required for the stated accessibility outcomes; no architectural or scope change.

## Issues Encountered

- **Typecheck blocked by another plan's in-flight edit:** `npm run typecheck` fails only with `app/api/user/import/route.ts(104,10): error TS2304: Cannot find name 'isValidDateOnly'.` That file is modified in the working tree by a parallel plan and is outside this plan's `files_modified`. Logged in `deferred-items.md`; no error originates from 10-04 files.
- **Full-repo lint did not complete in this environment:** `npm run lint` (and a scoped `eslint --no-cache` on the 13 changed files) exceeded 17 and 7 minutes respectively while still loading the ESLint/Next config module graph, with several parallel plan sessions running ESLint concurrently on a slow shared disk. The full run was terminated (SIGTERM, exit 143). Lint result is therefore **inconclusive**, not failing.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Shared primitives are ready for page-level work; `--success` and brand `--ring` tokens from 10-01 are already present in `app/globals.css`.
- Before merge: re-run `npm run lint` when the machine is not running parallel plan lints, and have the owning plan fix the `isValidDateOnly` import so the repo typecheck is green.
- Manual verification per plan (Tab to button/select for a solid brown ring in both themes; trigger a failed action to confirm the error toast persists) still needs a human/browser pass.

## Self-Check

- All per-task `<acceptance_criteria>` greps: PASS (card has no `bg-glass`/`backdrop-blur`, has `bg-card`; no `ring-ring/50` in the four primitives; no `focus-visible:ring-ring/50` in the six swept components; select has `max-lg:h-11`; textarea has `text-base md:text-sm`; button has no `text-[0.8rem]`; toast has no `bg-green`/`bg-red` and sets the error role; toaster exposes `onPause`).
- `npm test`: PASS (54/54).
- `rm -rf .next && npm run typecheck`: one unrelated error in `app/api/user/import/route.ts` (other plan).
- `npm run lint`: INCONCLUSIVE (environment timeout, see above).
- No commits created (explicit user override).

**Self-Check: PASSED** (with the documented unrelated typecheck error and inconclusive lint)
