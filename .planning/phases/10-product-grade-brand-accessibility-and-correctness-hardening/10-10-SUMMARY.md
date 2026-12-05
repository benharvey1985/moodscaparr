---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 10
subsystem: ui
tags: [accessibility, design-tokens, admin, achievements, auth, tailwind]

# Dependency graph
requires:
  - phase: 10-01
    provides: semantic token layer (success/warning/primary/secondary)
  - phase: 10-04
    provides: PageShell component
  - phase: 10-07
    provides: auth shell main#main landmark
provides:
  - Keyboard-operable admin user table with per-row labelled Manage action
  - Semantic-token admin and achievement surfaces
  - Distinct h1 per auth screen, password focus on failed sign-in, 20px checkbox in 44px row
affects: [verify-work, ui-review, a11y-audit]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Semantic badge recipe: bg-<token>/10 border-<token>/30 text-<token>"
    - "Per-screen h1 above a shared, non-heading brand shell"

key-files:
  created: []
  modified:
    - app/(app)/admin/page.tsx
    - app/(app)/admin/error.tsx
    - components/admin/admin-dashboard.tsx
    - components/admin/user-table.tsx
    - components/admin/invite-codes.tsx
    - components/admin/sso-config.tsx
    - app/(app)/achievements/page.tsx
    - components/achievements/achievement-card.tsx
    - components/achievements/achievement-list.tsx
    - components/achievements/unlock-toast.tsx
    - app/auth/layout.tsx
    - app/auth/login/page.tsx
    - app/auth/register/page.tsx
    - app/auth/reset-password/page.tsx

key-decisions:
  - "Used react-hook-form setFocus('password') instead of a manual input ref for failed sign-in focus"
  - "Removed the trophy emoji from unlock toast rather than threading an icon through the string-only toast API"
  - "Mapped Total Entries stat to secondary token to keep primary distinct from Total Users"

patterns-established:
  - "Admin/achievement badges use success/warning/destructive/primary/secondary tokens, never accent"

requirements-completed: [DS-04, DS-06, DS-08, DS-09, A11Y-04, A11Y-08, A11Y-09, A11Y-11, A11Y-13, A11Y-14]

# Metrics
duration: ~25min
completed: 2026-12-05
---

# Phase 10 Plan 10: Admin, Achievements, and Auth Hardening Summary

**Keyboard-operable admin table, token-based admin/achievement palettes, and three distinguishable auth screens with password focus on sign-in failure**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-12-05 (session start)
- **Completed:** 2026-12-05
- **Tasks:** 3/3
- **Files modified:** 14

## Accomplishments

- Admin user rows are no longer mouse-only: the row-level click handler and pointer cursor are gone, and each row carries an `aria-label`-labelled Manage button (`Open details for <name/email>`).
- Admin and achievement surfaces now read from the semantic token layer (`success`, `warning`, `destructive`, `primary`, `secondary`) instead of a second Tailwind palette.
- Admin and achievement pages use `PageShell` (`maxWidth="6xl"`), giving each a single display h1.
- Login, register, and reset-password each own a distinct `h1` (`Sign in`, `Create account`, `Reset password`) above the shared brand shell, which is now a non-heading `p`.
- Failed sign-in (non-403) moves focus to the password field; the "Keep me signed in" checkbox is `size-5 accent-primary` inside its `min-h-11` row; the social sign-in grouping has `role="group"`.

## Task Commits

No commits were made. Per the invoking override and project AGENTS.md, committing requires explicit user confirmation before commit. All 14 files are modified in the working tree and uncommitted.

1. **Task 1: Make admin rows keyboard-operable and tokenise admin colours** — uncommitted
2. **Task 2: Tokenise achievement colours and align the page shell** — uncommitted
3. **Task 3: Give each auth screen a heading and fix login focus and checkbox** — uncommitted

## Files Created/Modified

- `app/(app)/admin/page.tsx` — wrapped in `PageShell maxWidth="6xl" title="Admin"`, removed ad-hoc container/h1
- `app/(app)/admin/error.tsx` — `TriangleAlert` icon, generic copy, `console.error`; no raw `error.message`, no emoji
- `components/admin/admin-dashboard.tsx` — stat tiles use success/secondary/warning tokens
- `components/admin/user-table.tsx` — removed row click + `cursor-pointer`, added labelled Manage action
- `components/admin/invite-codes.tsx` — Exhausted badge uses warning token recipe
- `components/admin/sso-config.tsx` — Configured status uses `text-success`; loading grid `role="group"`
- `app/(app)/achievements/page.tsx` — `PageShell maxWidth="6xl" title="Achievements"`, no `font-bold`
- `components/achievements/achievement-card.tsx` — category colours from success/warning/primary/secondary; `duration-500` → `duration-300`
- `components/achievements/achievement-list.tsx` — category labels use matching token text/border
- `components/achievements/unlock-toast.tsx` — removed trophy emoji
- `app/auth/layout.tsx` — brand `h1` → non-heading `p`; `rounded-(--radius-moderate)`; `text-heading`
- `app/auth/login/page.tsx` — `Sign in` h1, `role="group"`, `size-5 accent-primary`, `setFocus("password")` on failure
- `app/auth/register/page.tsx` — `Create account` h1
- `app/auth/reset-password/page.tsx` — `Reset password` h1 above all reset states

## Decisions Made

- **`setFocus` over manual ref:** react-hook-form's `setFocus("password")` achieves the required focus move without splicing a second ref into the registered input.
- **Emoji removed from toast:** the toast API accepts only a string message, so the trophy emoji was dropped rather than adding icon plumbing.
- **Secondary token for Total Entries:** keeps the four admin stat tiles visually distinct without reusing `primary` twice.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Manual ref replaced by `setFocus`**
- **Found during:** Task 3
- **Issue:** Plan asked for a password input ref; the input already uses RHF's `register` ref, and merging refs adds fragile code.
- **Fix:** Destructured `setFocus` from `useForm` and call `setFocus("password")` after setting the invalid-credentials error.
- **Files modified:** `app/auth/login/page.tsx`
- **Verification:** typecheck/lint pass; focus logic path is exercised on the non-403 auth error branch.

**2. [Rule 1 - Bug] Emoji could not live inside string toast**
- **Found during:** Task 2
- **Issue:** `addToast` takes `message: string`, so a Lucide `Trophy` icon cannot be embedded.
- **Fix:** Removed the `🏆` emoji; plan explicitly allowed removal.
- **Files modified:** `components/achievements/unlock-toast.tsx`
- **Verification:** no non-mood emoji remains in the file.

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug). **Impact:** none on behavior; both are implementation-level equivalents.

## Issues Encountered

- The first `rm -rf .next && npm run typecheck` reported a transient `onMonthChange` error in `app/(app)/calendar/page.tsx`, which is outside this plan's files. A clean rerun of `npm run typecheck` exited 0. No calendar change was made; treated as an unrelated/pre-existing condition.

## Verification Results

- `npm run typecheck` → exit 0
- `npm test` → exit 0 (57 pass, 0 fail)
- `npm run lint` → exit 0
- Task 1 greps: no `cursor-pointer`, `Open details for` present, no palette classes in `components/admin`, `role="group"` present, no `error.message`, no `⚠️`
- Task 2 greps: `PageShell` present, no green/amber/blue/purple palette classes in `components/achievements`
- Task 3 greps: all three heading copies present, no `rounded-[--` in `app/auth/layout.tsx`, `role="group"` present, `size-5 accent-primary` present

## Known Stubs

None.

## Next Phase Readiness

- Production files are ready to commit once the user confirms per AGENTS.md.
- Remaining plan in this phase (if any) can proceed; no cross-task edits were made.

## Self-Check: PASSED

- All 14 declared files modified and present.
- Acceptance criteria for all three tasks verified via grep.
- Plan-level verification commands all exited 0.
