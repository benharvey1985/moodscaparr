# Phase 11: Multiple mood logs per day — Context

**Gathered:** 2026-12-05 (auto)
**Status:** Ready for planning
**Source:** UAT decision + `ML-01..ML-09`

<domain>
## Phase Boundary

Allow more than one mood log per local day end-to-end: create, import, dashboard, calendar, analytics, streak, and copy. Remove the one-entry-per-day invariant introduced in the #28 correctness work, without deleting existing data.

Out of scope: offline/PWA (Phase 12), changing the 3-step wizard fields, new mood categories.
</domain>

<decisions>
## Implementation Decisions

- Multiple rows per `(userId, localDate)` are valid; `createdAt` orders them and is the per-log timestamp.
- No DB uniqueness on local day. The partial unique index is dropped on deploy; keep it only as a historical artifact.
- API `POST /api/mood-entries` always creates; no advisory lock, no 409 duplicate-day path, no `existingId`.
- Quick Log removes conflict/Edit-existing UI; each save is a new log.
- Calendar aggregates a day: average intensity + dominant category/mood + entry count; a day click opens a list of that day's logs.
- Dashboard shows today's latest log plus a count when >1.
- Streak already counts distinct days; keep that. Entry totals and analytics frequency count individual logs.
- Import creates multiple same-day rows; conflicts remain only for ID ownership/content mismatch.
- Existing duplicate-day legacy rows keep their `localDate`; no data rewrite.
</decisions>

<canonical_refs>
- `.planning/REQUIREMENTS.md` — ML-01..ML-09
- `.planning/ROADMAP.md` — Phase 11 goal/criteria
- `app/api/mood-entries/route.ts` — POST guard to remove
- `lib/api/import-plan.ts`, `app/api/user/import/route.ts` — same-day conflict to remove
- `components/calendar/calendar-data.ts`, `calendar-heatmap.tsx`, `app/(app)/calendar/page.tsx` — day aggregation/list
- `app/(app)/dashboard/page.tsx`, `components/quick-log.tsx` — today + repeated logging
- `lib/stats.ts` — distinct-day streak already correct
- `prisma/sql/moodentry-localdate-unique.sql`, `entrypoint.sh`, `scripts/backfill-local-dates.ts` — index removal
</canonical_refs>

<specifics>
- Day aggregate: count, average intensity, dominant category by frequency (tie: latest).
- Calendar cell count badge only when count > 1.
- Day dialog entry order: `createdAt` desc.
- Dashboard text: `2 logs today` (or `1 log today`).
- Keep one entry dialog component working for single-entry clicks from History.
</specifics>

<deferred>
## Deferred Ideas
- Per-log editing from the day list beyond opening the existing wizard.
- Aggregate mood score weighting changes.
- PWA/offline queue (Phase 12).
</deferred>

---

*Phase: 11-multiple-mood-logs-per-day*
*Context gathered: 2026-12-05 (auto)*
