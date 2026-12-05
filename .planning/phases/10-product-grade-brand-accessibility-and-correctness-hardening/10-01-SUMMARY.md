---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 01
subsystem: ui/design-system
tags: [tailwind-v4, css-tokens, next-font, lora, raleway, wcag-contrast, dark-mode]

# Dependency graph
requires:
  - phase: 06-layout-shell-session
    provides: app shell, theme provider, existing glass/sidebar token consumers
provides:
  - Warm-journal light/dark color token contract (#FFFBEB / #1C1917 surfaces)
  - Theme-specific chart ramps with >=3:1 contrast against each card
  - Semantic success/warning and mood-on tokens
  - Brand focus ring (#92400E light / #D97706 dark) at full opacity
  - Lora headings and Raleway body fonts via next/font variables
  - Codified caption/label/body/heading/display type scale
affects:
  - 10-02 and later UI plans (consume tokens and type scale)
  - any page/component reading chart, sidebar, success, warning, mood-on tokens

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Semantic Tailwind v4 tokens defined in :root/.dark and exposed through @theme inline"
    - "Fonts self-hosted at build time via next/font/google with CSS variable handoff"
    - "Type scale codified as --text-* theme tokens (no arbitrary text-[...] sizes)"

key-files:
  created: []
  modified:
    - app/globals.css
    - app/layout.tsx

key-decisions:
  - "Kept existing token names so @theme inline and downstream utilities keep resolving"
  - "Separated --input (#78716C / #A8A29E) from --border (#F1E8E2 / #57534E) to meet WCAG 1.4.11 3:1 control boundaries"
  - "Removed the universal 50%-alpha outline so focus rings render at full brand opacity"
  - "Retained Geist Mono because font-mono is used by invite-code UI"

patterns-established:
  - "Light surfaces warm cream, dark surfaces warm stone; no stock shadcn oklch greys for core tokens"
  - "Chart tokens per theme, each >=3:1 against its own card"
  - "Page type uses text-caption/label/body/heading/display tokens"

requirements-completed: [DS-01, DS-02, DS-03, DS-06, A11Y-02, A11Y-12]

# Metrics
duration: ~25min
completed: 2026-12-05
---

# Phase 10 Plan 01: Brand Tokens and Typography Summary

**Warm-journal design contract installed as code: cream/stone light and dark token layers, per-theme chart ramps, semantic tokens, full-opacity brown focus ring, and Lora/Raleway self-hosted via next/font**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-12-05 (session start)
- **Completed:** 2026-12-05T10:10:31Z
- **Tasks:** 2/2
- **Files modified:** 2

## Accomplishments

- Rewrote light and dark palettes in `app/globals.css` to the approved warm-journal UI-SPEC values, including sidebar, chart, success/warning, and mood-on tokens.
- Reconciled `--input` with WCAG 1.4.11 by giving controls a distinct 3:1-capable boundary from the lighter divider `--border`.
- Removed the cool radial body gradients and the 50%-alpha universal ring, leaving the brand ring token at full opacity.
- Added the caption/label/body/heading/display type scale to `@theme inline`.
- Replaced the Geist sans stack with Lora (headings) and Raleway (body) while retaining Geist Mono for `font-mono` consumers.

## Task Commits

No commits were created. Per the user's `AGENTS.md` workflow and the explicit execution override, all edits are intentionally left uncommitted for user confirmation. Commit staging was not performed.

1. **Task 1: Rewrite light/dark tokens, chart ramps, and semantic tokens** - uncommitted
2. **Task 2: Load Lora and Raleway and wire --font-heading** - uncommitted

## Files Created/Modified

- `app/globals.css` - Brand light/dark tokens, chart ramps, semantic and mood-on tokens, sidebar tokens, type scale, full-opacity ring, gradient removal, brand hex print overrides.
- `app/layout.tsx` - Lora + Raleway via `next/font/google`, variable classes on `<html>`, Geist Mono retained.

## Decisions Made

- Kept all existing token names to avoid breaking `@theme inline` resolution.
- `--input` intentionally differs from `--border`; `#F1E8E2` fails the 3:1 control-boundary requirement against white.
- Removed `outline-ring/50` entirely rather than scoping it, matching audit finding M6.
- Updated the print `:root, .dark` override from stock oklch greys to brand hex equivalents so print output matches the brand and no stock grey tokens remain.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Print overrides still carried stock shadcn greys**
- **Found during:** Task 1
- **Issue:** The plan's success criteria require no stock `oklch(... 0 0)` grey for background/card/primary tokens, but the `@media print` block still redeclared them.
- **Fix:** Converted the print block's background/card/primary/muted/border values to brand hex equivalents (white paper, `#1C1917` ink, `#92400E` primary).
- **Files modified:** `app/globals.css`
- **Verification:** `grep -n "oklch" app/globals.css` shows only intentional mood and glass values; no stock grey background/card/primary remains.
- **Committed in:** uncommitted (user confirmation required)

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** No scope creep; the change keeps print output on-brand and satisfies the plan's grey-token criterion.

## Issues Encountered

- None affecting implementation. The repo-wide lint run was slow under concurrent load but completed cleanly.

## User Setup Required

None - no external service configuration required.

## Verification

- `grep` acceptance suite for Task 1: PASS (brand hex present, no `outline-ring/50`, no body gradient, glass tokens present, both `--input` values present).
- `rm -rf .next && npm run typecheck`: exit 0.
- `npm test`: exit 0, 54/54 pass.
- `npm run lint`: exit 0 (whole repo). Scoped `npx eslint app/layout.tsx`: exit 0.
- Contrast spot-checks (WCAG formula): `#1C1917` on `#FFFBEB` = 16.86:1; `#57534E` on `#FFFFFF` = 7.63:1; `#A8A29E` on `#292524` = 6.01:1; `#78716C` on `#FFFFFF` = 4.80:1. Chart ramps range 4.47-7.09:1 (light) and 7.06-10.25:1 (dark).
- Manual browser check (light/dark `/dashboard`, Lora headings, visible brown focus ring) not performed in this non-interactive run.

## Self-Check: PASSED

- `app/globals.css` exists and contains the approved token values — FOUND.
- `app/layout.tsx` exists and wires `--font-lora` / `--font-raleway` — FOUND.
- Task 1 grep suite — PASS.
- `npm run typecheck` — exit 0.
- `npm test` — exit 0 (54/54).
- `npm run lint` — exit 0.
- No commits created by design (user confirmation required before commit).

## Known Stubs

None - this plan changes token and font wiring only; no data-rendering stubs introduced.

## Next Phase Readiness

- Token contract and typography are ready for downstream page/component plans.
- Follow-up UI plans should consume `text-caption/label/body/heading/display` and semantic tokens instead of arbitrary values.
- Working tree includes unrelated pre-existing modifications; only `app/globals.css` and `app/layout.tsx` belong to this plan.

---
*Phase: 10-product-grade-brand-accessibility-and-correctness-hardening*
*Completed: 2026-12-05*
