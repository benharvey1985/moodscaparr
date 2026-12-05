# Phase 10: Product-grade brand, accessibility, and correctness hardening - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning
**Source:** Audit intake (UI/UX + ponytail) with user decisions

<domain>
## Phase Boundary

Rework Moodscaparr from a stock-shadcn junior build into a deliberate warm-journal product, and close every Must + Should + Nice audit finding from `.planning/research/audit-uiux.md` and `.planning/research/audit-ponytail.md`.

In scope: design tokens, typography, chart/calendar colour, page shell, accessibility, copy/error handling, streak/import correctness, auth-surface hardening, API validation, query performance, dead-code removal, regression tests.

Out of scope: new product features, OAuth/email provider changes, deployment topology, visual redesign beyond the confirmed warm-journal direction.
</domain>

<decisions>
## Implementation Decisions

### Brand
- Warm-journal palette is the contract: `#92400E` primary, `#A16207` secondary, `#6366F1` accent, `#FFFBEB` background; dark tokens defined in `10-UI-SPEC.md`.
- Lora headings, Raleway body. The draft `06-UI-SPEC.md` neutral/Geist direction is superseded, not ratified.
- Soft UI elevation replaces glass cards; blur is allowed only on nav chrome (mobile nav, sticky header, desktop sidebar, dropdown, sheet).
- Lucide is the only structural icon set; emoji remain only as mood data.
- `#6366F1` accent is limited to active/selected states, never primary buttons.

### Scope
- All audit Must, Should, and Nice items are in scope (user selection 2026-12-05).
- Accessibility target: WCAG 2.2 AA in light and dark.
- Keep existing interaction patterns (Base UI, TanStack Query, shadcn wrappers); no new UI dependencies.

### Correctness
- One entry per user/local day is an invariant; import must skip duplicates and a partial unique index prevents recurrence.
- Streak is always whole-history and timezone-aware, independent of analytics range filters.
- Raw server errors never reach production UI.

### Security
- Proxy matcher excludes only real static file extensions.
- Every admin route enforces admin auth at handler level regardless of middleware.
- Shared JSON reader returns 400 rather than throwing.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/research/audit-uiux.md` — 9 must / 19 should / 7 nice UI findings with file:line and measured ratios.
- `.planning/research/audit-ponytail.md` — 3 must / 9 should / 6 lean findings with failure cases.
- `.planning/REQUIREMENTS.md` — v2.0 Requirements (DS, A11Y, UX, DATA, SEC, API, PERF, LEAN).
- `.planning/phases/10-.../10-UI-SPEC.md` — approved tokens, type scale, copy, interaction contract.
- `AGENTS.md` — atomic commits; bug workflow (issue → investigate → fix → confirm → commit → close).
- `app/globals.css` — current token source; `app/layout.tsx` font wiring.
- `components/ui/*`, `app/(app)/*` — implementation surfaces listed in the UI audit.
- `app/api/analytics/route.ts`, `app/api/user/import/route.ts`, `proxy.ts`, `app/api/admin/settings/[key]/route.ts` — correctness/security targets.
</canonical_refs>

<specifics>
## Specific Ideas

- Audit file:line references are authoritative; do not re-derive findings.
- `rounded-(--radius-*)` is required Tailwind v4 syntax; bare brackets compile invalid.
- Calendar intensity 4–7 needs white text (4.88–5.38:1) or a darker ramp.
- History skeleton should mirror the entry list, not the dashboard.
- Eliminate `X-Entry-Count` dead branch by setting the header on export.
- Seed constants import from `types/mood.ts`; no second copy.
</specifics>

<deferred>
## Deferred Ideas

- Authenticated visual screenshot testing (routes are login-gated); verification uses code assertions plus manual browser checks.
- Rate-limiter cron infrastructure; this phase only removes the per-request table-wide delete.
- Any neutral-theme alternative: rejected by the brand decision.
</deferred>

---

*Phase: 10-product-grade-brand-accessibility-and-correctness-hardening*
*Context gathered: 2026-12-05 from audit reports + user decisions*
