---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 09
subsystem: ui
tags: [settings, wizard, accessibility, focus-management, reduced-motion, page-shell]

requires:
  - phase: 10-07
    provides: PageShell component and warm display typography tokens
  - phase: 10-01
    provides: warm palette and text-label token
provides:
  - PageShell adoption on settings and wizard routes
  - Focus-first-invalid profile validation with aria-describedby wiring
  - Corrected wizard action hierarchy ("Save entry" primary, "Add more detail" outline)
  - Reduced-motion guards on quick log, wizard mood tiles, and theme toggle
affects: [10-verify, 11, 12]

tech-stack:
  added: []
  patterns:
    - "react-hook-form handleSubmit(onValid, onInvalid) + setFocus for first-invalid focus"
    - "motion-reduce:transform-none motion-reduce:transition-none with duration 150-300ms"

key-files:
  created: []
  modified:
    - app/(app)/settings/page.tsx
    - components/settings/profile-form.tsx
    - components/settings/data-import.tsx
    - app/(app)/wizard/page.tsx
    - app/(app)/wizard/wizard-edit.tsx
    - components/wizard/step-mood-picker.tsx
    - components/wizard/step-reflection.tsx
    - components/quick-log.tsx
    - components/theme-toggle.tsx

key-decisions:
  - "Used react-hook-form setFocus in the invalid-submit callback instead of manual field refs (keeps the existing form pattern)."
  - "Wizard PageShell lives in wizard-edit.tsx where editId is known; page.tsx keeps only Suspense + skeleton."
  - "No git commits made: AGENTS.md requires user confirmation before committing."

patterns-established:
  - "PageShell(maxWidth, title, description) for every app route container"
  - "Invalid submits focus the first invalid control via handleSubmit's error callback"

requirements-completed: [DS-08, DS-09, A11Y-06, A11Y-10, A11Y-11, UX-04]

duration: ~25 min
completed: 2026-12-05
---

# Phase 10 Plan 09: Settings, Wizard, Quick Log, and Theme Toggle Hardening Summary

**Settings and wizard now use PageShell with display headings; profile submits focus the first invalid field with described-by errors; wizard saves in one primary click; and hand-rolled motion honours prefers-reduced-motion.**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-12-05T00:00:00Z (approx)
- **Completed:** 2026-12-05
- **Tasks:** 3/3
- **Files modified:** 9

## Accomplishments

- Settings now renders through `PageShell` (`maxWidth="5xl"`, single display `h1`) with the existing subcopy as description; cards and dialogs untouched.
- Profile form now runs validation before the API call, focuses the first invalid field in DOM order on failure, and wires `aria-describedby` for name, timezone, and streak-goal errors (stable ids `profile-name-error`, `profile-timezone-error`, `profile-streak-goal-error`).
- Import copy now states that entries duplicating an existing day are reported as conflicts and not imported.
- Wizard action hierarchy corrected: "Save entry" is the primary button, "Add more detail" is outline, and both wizard save paths use the same sentence-case label.
- Wizard routes use `PageShell` at `maxWidth="3xl"` with "New Entry"/"Edit Entry"; the duplicate raw `text-2xl font-bold` h1 is gone.
- Quick-log category/mood tiles and the theme toggle icon now carry `motion-reduce:transform-none motion-reduce:transition-none`, with transitions capped at 200–300ms; wizard mood tiles get the same guard and `text-label` label sizing.

## Task Commits

No commits were created — the parent session's override (and AGENTS.md) requires user confirmation before committing. Changes are staged in the working tree only:

1. **Task 1: Settings shell and profile-form error focus** — uncommitted (9 files touched across plan)
2. **Task 2: Wizard hierarchy, label, input size, and motion** — uncommitted
3. **Task 3: Quick-log and theme-toggle motion guards** — uncommitted

## Files Changed

| File | Change |
|------|--------|
| `app/(app)/settings/page.tsx` | PageShell wrapper, removed ad-hoc container and h1 |
| `components/settings/profile-form.tsx` | `handleSubmit(onSubmit, onInvalid)` + `setFocus`, aria-describedby, streak error id |
| `components/settings/data-import.tsx` | Duplicate-day conflict copy |
| `app/(app)/wizard/page.tsx` | Dropped `px-4 py-8` container |
| `app/(app)/wizard/wizard-edit.tsx` | PageShell 3xl + dynamic title, removed raw h1 |
| `components/wizard/step-mood-picker.tsx` | Save primary / Add more detail outline, sentence case, motion guard, `text-label` |
| `components/wizard/step-reflection.tsx` | "Save Entry" → "Save entry" |
| `components/quick-log.tsx` | Motion guards + duration-200 on tile hovers |
| `components/theme-toggle.tsx` | `transition-transform duration-300 motion-reduce:transition-none` |

## Verification

| Command | Result |
|---------|--------|
| `rm -rf .next && npm run typecheck` | PASS (exit 0) |
| `npm test` | PASS — 57/57 tests |
| `npm run lint` | PASS (exit 0) |
| Task 1 grep gate (`PageShell`, `aria-describedby`, no "duplicates are preserved") | PASS |
| Task 2 grep gate (`Save entry` ×2, `motion-reduce`) | PASS |
| Task 3 grep gate (`motion-reduce:transition-none` ×2, no `duration-500`) | PASS |

Manual checks (not run — no browser automation in this subagent): empty-name submit focus, 375px wizard zoom, reduced-motion tile zoom. These remain for `/gsd-verify-work`.

## Deviations from Plan

### Auto-fixed / adjusted implementation details

1. **[Rule 2 - Missing critical] Duplicate-day import copy**
   - The "Date/category duplicates are preserved" sentence had already been corrected in the uncommitted working tree by prior plan work; the only remaining claim was absent. Added an explicit "Entries duplicating an existing day are reported as conflicts and not imported." sentence to the card description.
   - Commit: none (no-commit override).

2. **[Implementation detail] First-invalid focus via setFocus, not manual refs**
   - Plan asked to "wire field refs". Used react-hook-form's `setFocus` from the `handleSubmit` invalid callback instead — same library, no ref collisions with `register`, and it satisfies the acceptance criterion (focus moves to the first invalid field). DOM order is `name → country → timezone → streakGoal`.

3. **[Plan drift] "Mood-search input"**
   - `step-mood-picker.tsx` has no search input; its only raw text input (the date field) was already `text-base md:text-sm` in the working tree. Verified 16px-below-`md`; no further change needed.

4. **[Structural] PageShell location for wizard**
   - `app/(app)/wizard/page.tsx` is a server component and cannot know `editId`; `PageShell` with the dynamic title lives in `wizard-edit.tsx` instead, and `page.tsx` keeps only `Suspense` + `WizardSkeleton`. One `h1` per route still holds.

**Total deviations:** 4 documented adjustments, 0 unplanned failures. **Impact:** none on scope; behaviour matches plan intent.

## Known Stubs

None.

## Threat Flags

None — no new network endpoints, auth paths, or trust-boundary file access. The wizard primary/secondary variants implement the T-10-29 mitigation; T-10-27/T-10-28 remain accepted.

## Self-Check: PASSED

- All 9 expected files modified on disk.
- Grep acceptance gates for all three tasks pass.
- Typecheck, 57/57 tests, and lint pass.
- No commits made per explicit no-commit override.
