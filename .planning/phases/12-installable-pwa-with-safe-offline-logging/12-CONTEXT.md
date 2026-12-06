# Phase 12: Installable PWA with safe offline logging — Context

**Gathered:** 2026-12-05 (auto, from orchestrator proposal accepted by user)
**Status:** Ready for planning
**Source:** Roadmap Phase 12 + `PWA-01..07` + user scope decisions

<domain>
## Phase Boundary

Make Moodscaparr installable and safely usable offline without reintroducing cross-account data leaks or non-idempotent sync.

In scope: web app manifest, icons, install prompt, iOS Add-to-Home-Screen guide, a conservative service worker, a per-user offline mood-log outbox with idempotent replay, conflict UI, logout cleanup, a reminder scheduler that actually runs in deployment, and Playwright isolation tests.

Out of scope: full offline CRUD (edits/deletes offline), field-level merge, native apps, background sync as the only replay mechanism, Lighthouse PWA score chasing.
</domain>

<decisions>
## Implementation Decisions

- **Reminders: email-only for v1.** Web push is deferred (iOS requires installed PWA + permission and adds a large lifecycle surface). `PWA-06` explicitly allows email-first.
- **Scheduler runs inside the existing app container.** A guarded `setInterval`/loop started from the server entrypoint (or a dedicated worker module in the same process), idempotent per UTC hour/day, timezone + DST aware per user. No new container unless research proves the existing process cannot host it.
- **Offline logging: creates only.** Queue only new mood log creates. Offline edits/deletes are out of scope; the UI disables them offline.
- **Replay is idempotent via a client mutation id.** Outbox items carry a UUID; the server stores it on the entry (or a small idempotency table) and returns the existing row on duplicate replay. No duplicate logs from retries.
- **Service worker caches static assets + an offline page only.** Never authenticated HTML or API responses. No `next-pwa`/webpack plugin; hand-write a minimal SW served from `public/` and registered client-side.
- **Queue is per-user and cleared on logout/user switch.** Key by user id; clear queue, caches, and any push subscription on sign-out.
- **Conflicts: replace / keep / discard.** No field-level merge. Conflict is detected when a queued create would duplicate an existing known log (same local day + identical payload) or when a queued item fails validation on replay.
- **PWA install affordance** is additive: manifest + icons + `beforeinstallprompt` handling; iOS shows an explicit Share → Add to Home Screen guide.
- **No Lighthouse PWA score target.** Correctness and isolation are the success criteria.

## Research resolutions
- **Reminders are opt-in, default off**, with a Settings toggle. A user never receives reminder email unless they enable it.
- **Ship the existing icon mark** (`public/app-icon.svg` / `logo.svg`) rendered to the required PNG sizes for v1; no brand recolor.
- **Playwright runs via `npm run test:e2e`** locally/Docker. No CI workflow exists, so this is the documented verification command for PWA-07.

## Phase 11 carry-over
- Multiple logs per day are valid; offline queue must tolerate them and never collapse same-day logs.
- Entry milestones count distinct days; replaying a queued log must not double-count.
</decisions>

<canonical_refs>
- `.planning/REQUIREMENTS.md` — PWA-01..PWA-07
- `.planning/ROADMAP.md` — Phase 12 goal/criteria
- `app/api/mood-entries/route.ts` — POST to make idempotent
- `prisma/schema.prisma` — add client mutation id / idempotency storage
- `components/quick-log.tsx`, `components/wizard/wizard-page.tsx` — offline submit path
- `lib/auth*`, `app/api/auth` — logout hook to clear queue
- `public/` — manifest, icons, service worker, offline page
- Existing email/Resend path — reminder delivery
- `tests/*.test.ts` — unit coverage; Playwright for offline/isolation
</canonical_refs>

<specifics>
- Manifest: `name`, `short_name`, `start_url`, `display: standalone`, theme/background colors from the warm-journal palette, 192/512 PNG + maskable, apple-touch-icon.
- Offline page: static, branded, explains queued logs will sync.
- Outbox storage: IndexedDB (or localStorage if research justifies), namespaced by user id.
- Replay triggers: on reconnect, on app foreground, on manual retry. Background Sync is a bonus, not the only mechanism.
- Scheduler idempotency: store last-sent key per user/day; DST handled by comparing local date via the user's timezone.
- Tests: offline replay creates exactly one row; two users' queues never cross; expired session replay is rejected and surfaced, not silently dropped.
</specifics>

<deferred>
## Deferred Ideas
- Web push notifications and subscription lifecycle (email-first v1).
- Offline edit/delete with conflict merge.
- Per-entry offline photos/attachments.
- Lighthouse PWA scoring.
</deferred>

---

*Phase: 12-installable-pwa-with-safe-offline-logging*
*Context gathered: 2026-12-05 (auto)*
