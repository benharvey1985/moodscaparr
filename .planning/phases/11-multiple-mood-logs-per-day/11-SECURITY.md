---
phase: 11
slug: multiple-mood-logs-per-day
status: verified
asvs_level: 1
block_on: high
threats_total: 22
threats_closed: 22
threats_open_blocking: 0
residual_medium: 0
created: 2026-12-05
audited: 2026-12-05
rechecked: 2026-12-05
rechecked_f02: 2026-12-05
residual_warning: 0
---

# Phase 11 — Security Verification (Multiple Mood Logs Per Day)

> Retroactive verification that every threat declared in the `11-*-PLAN.md`
> `<threat_model>` blocks is actually present in the executed code. Documentation
> and intent were not accepted as evidence. Implementation files were not modified.
>
> **Re-check 2026-12-05:** F-01 (unthrottled POST) re-verified after a per-user
> rate limiter was added to `POST /api/mood-entries`. Finding **CLOSED**;
> T-11-08 now fully mitigated.
>
> **F-02 re-check 2026-12-05:** entry-count milestones (`first-entry`,
> `double-digits`, `half-century`, `century`) now use `distinctDays`. Finding
> **CLOSED** for entry-count farming; exploration/reflection badges are unchanged
> by design (see F-02r). Verdict: **PASS**.

**Scope audited:** `app/api/mood-entries/route.ts`, `app/api/mood-entries/[id]/route.ts`,
`app/api/user/import/route.ts`, `lib/api/import-plan.ts`, `lib/mood-validation.ts`,
`lib/rate-limit.ts`, `prisma/schema.prisma`, `entrypoint.sh`,
`prisma/sql/moodentry-localdate-index-remove.sql`,
`app/api/mood-entries/calendar/route.ts`, `app/(app)/calendar/page.tsx`,
`components/calendar/*`, `app/(app)/dashboard/page.tsx`, `components/quick-log.tsx`,
`components/wizard/wizard-page.tsx`, `lib/api/mood-entries.ts`, `lib/stats.ts`,
`lib/achievements.ts`, `proxy.ts`, and the Phase 11 tests.

---

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| client → proxy | every non-static path; auth + ban gate before handlers |
| client → POST /api/mood-entries | untrusted JSON; unconditional create, now per-user rate-limited |
| client → PUT /api/mood-entries/[id] | untrusted JSON; ownership-scoped mutate |
| client → POST /api/user/import | attacker-controlled ids, timestamps, and content |
| import/create/achievement → Postgres | per-user advisory lock; parameterised raw SQL |
| API JSON → calendar/day dialog | entry content rendered into cells and the day list |
| container start → Postgres | `db push`, then idempotent index DROP, fail-closed |

---

## Threat Register — Verification

| Threat ID | Category | Component | Disposition | Evidence (actual code) | Status |
|-----------|----------|-----------|-------------|------------------------|--------|
| T-11-01 | Tampering | entrypoint index step | mitigate | `prisma/sql/moodentry-localdate-index-remove.sql:9` single static `DROP INDEX IF EXISTS "MoodEntry_userId_localDate_key"` (no interpolation); run from `entrypoint.sh:16-19` with `exit 1` on failure | closed |
| T-11-02 | DoS | missing day index | mitigate | `prisma/schema.prisma:104` `@@index([userId, localDate])` (non-unique); disposable proof in `11-01-SUMMARY` (legacy absent, `..._idx` present) | closed |
| T-11-03 | Info disclosure | docs/backfill output | accept | Backfill prints only userId + localDate + counts (`scripts/backfill-local-dates.ts:66-83`). R-01 | closed |
| T-11-04 | EoP | backfill script | mitigate | Diff only changes log copy/index lookup; no delete/merge/ownership change (`backfill-local-dates.ts`: "No rows were deleted or merged.") | closed |
| T-11-05 | Spoofing | create/PUT/import | mitigate | `mood-entries/route.ts:31-34`; `[id]/route.ts:31-34,91-94`; `import/route.ts:63-66` all return 401 without a session; PUT/GET/DELETE return 404 on foreign owner (`[id]/route.ts:23,54,92`) | closed |
| T-11-06 | Tampering | POST body | mitigate | `createMoodEntrySchema.safeParse` (`route.ts:52-55`); sole mapper `moodEntryWriteData` (`mood-validation.ts:133-151`); `localDateSchema` rejects non-canonical dates (`:13-15`) | closed |
| T-11-07 | Tampering | import id collision | mitigate | `import-plan.ts:15-19` — foreign owner or changed content ⇒ `conflict`; identical ⇒ `skip`; route only ever calls `create` (`import/route.ts:115-120`) | closed |
| T-11-08 | DoS | import chunk + create flood | mitigate | Import: limiter 120/min (`import/route.ts:15,69-75`) + advisory lock (`:90`). Create: per-user limiter 60/min (`mood-entries/route.ts:6,13,36-43`), checked after auth, before parsing; 429 with `retryIn`. See **F-01 (re-check: CLOSED)** | closed |
| T-11-09 | Info disclosure | 409 `existingId` payload | mitigate | Removed from both routes (no `existingId` outside `.planning/`); client `MoodApiError` now `{message,status}` only (`lib/api/mood-entries.ts:4-11,17-20`) | closed |
| T-11-10 | Repudiation | repeated logs | accept | Each row has its own `id`/`createdAt`; no audit trail required for a diary. R-02 | closed |
| T-11-11 | Tampering | day dialog rendering | mitigate | `day-entries-dialog.tsx:62-83` uses React text nodes; no `dangerouslySetInnerHTML` anywhere in `app/ components/ lib/`; mood lookup via `MOODS[...]` with fallbacks | closed |
| T-11-12 | Info disclosure | calendar fetch | accept | `mood-entries/calendar/route.ts:10-14,29-49` scopes every query by `session.user.id`. R-03 | closed |
| T-11-13 | DoS | grouping/aggregate | mitigate | Client-side O(n log n) sort/group only (`calendar-data.ts:49-107`); no new fetch. Write-side amplification now capped by F-01 fix | closed |
| T-11-14 | A11y | heat-map cells | mitigate | `calendar-heatmap.tsx:42-54,109-110` label carries count/avg/dominant; pill `aria-hidden` (`:115-122`); `min-h-11` targets | closed |
| T-11-15 | Tampering | Quick Log repeated saves | mitigate | No client authority: POST re-authenticates and re-validates each request; `localDate` constrained to profile today (`quick-log.tsx:45`); server is authoritative | closed |
| T-11-16 | DoS | repeated clicks | mitigate | `pendingRef` + `isPending` guard (`quick-log.tsx:28,45,58,72`); deliberate abuse now additionally capped server-side by T-11-08 limiter | closed |
| T-11-17 | Info disclosure | removed conflict link | mitigate | `existingId` fully removed from `quick-log.tsx`, `wizard-page.tsx`, `lib/api/mood-entries.ts` | closed |
| T-11-18 | Repudiation | dashboard latest selection | mitigate | Deterministic ISO compare + server `createdAt desc` (`dashboard/page.tsx:76-82`, `mood-entries/route.ts:23`) | closed |
| T-11-19 | Tampering | test suite | mitigate | `tests/analytics-multilog.test.ts:44-72` pins per-log totals + per-day streak; `tests/import-duplicate.test.ts` pins id-only conflicts; 24/24 targeted tests pass | closed |
| T-11-20 | Info disclosure | docs | accept | Docs describe behaviour only; no secrets/ids added. R-04 | closed |
| T-11-21 | Repudiation | docs claims | mitigate | `rg` shows no "one entry per" / "re-applies the partial unique index" in `app components lib docs README.md`; only the intentional drop comment remains | closed |
| T-11-SC | Tampering | `postgres:16` pull | accept | Official image, throwaway container, removed after proof. R-05 | closed |

---

## Regression Checks Requested

| Check | Result | Evidence |
|-------|--------|----------|
| POST always creates, still auth + validates, no IDOR/tenant bleed | PASS | `route.ts:31-62` — session → 401, JSON → 400, zod → 400, then `create({...writeData, userId})`; `userId` is assigned **after** the body spread, so a body `userId` cannot override it; unknown keys stripped by the schema |
| PUT drops duplicate-day rule but keeps ownership | PASS | `[id]/route.ts:50-69` — advisory lock, `findUnique` + `userId` check → 404, merged-schema 400, update; the old `duplicate`/`conflict`/`existingId` block is gone |
| Import conflicts only on id ownership/content; same-day cannot overwrite another user | PASS | `import-plan.ts:15-19`; import only calls `tx.moodEntry.create` (`:115-120`) — never update/upsert; foreign id ⇒ `conflict`; `userId` applied after spread |
| Advisory lock + import rate limit intact | PASS | Import lock `:90`, limiter `:15,69-75`; PUT lock `:51`; achievements lock `lib/achievements.ts:46` |
| Legacy partial unique index dropped idempotently | PASS | `DROP INDEX IF EXISTS "MoodEntry_userId_localDate_key"` (`sql:9`), run every start after `db push`, `exit 1` on failure |
| New `MoodEntry_userId_localDate_idx` non-unique | PASS | `schema.prisma:104` `@@index([userId, localDate])`; proof in 11-01-SUMMARY (`CREATE INDEX ...`, not UNIQUE) |
| No data deleted | PASS | DROP INDEX does not touch rows; backfill only fills null `localDate` and prints "No rows were deleted or merged." |
| No new unauthenticated surface | PASS | No new route added (only `components/calendar/day-entries-dialog.tsx`); `proxy.ts` auth-gates every `/api/*` except intentional `api/auth`/`api/health`; the new limiter runs **after** auth, so anonymous requests cannot write `ApiRateLimit` rows |
| No new raw SQL injection | PASS | New SQL is a static file; all Prisma raw calls are tagged-template parameters (`route` locks, `rate-limit.ts:29-42`, `achievements.ts:65-85`) |
| No info disclosure in multi-log dialogs | PASS | Dialog renders only the caller's own entries; no `existingId`; no `dangerouslySetInnerHTML` |
| No cross-user calendar aggregation | PASS | Calendar route filters `userId: session.user.id` on all four queries (`:29-49`); grouping is client-side over that scoped array |
| Rate limiting / achievement side effects unchanged | PASS | Import limiter and all achievement calls unchanged; POST now adds a 60/min per-user limiter (F-01 fix). Achievement semantics unchanged. |

---

## F-01 Re-Check (2026-12-05)

**Original finding:** `POST /api/mood-entries` was unthrottled; each create also ran a full
per-user achievement aggregate + `findMany` + `computeStreak`, so removing the 1/day cap
allowed unbounded row growth and O(n)-per-write recompute.

**Fix verified in code:**

| Property | Evidence | Result |
|----------|----------|--------|
| Limiter defined | `route.ts:13` `createLimiter = rateLimit({ interval: 60000, max: 60 })` | present |
| Applied after auth | auth 401 at `route.ts:31-34`; `check` at `:37` | unauthenticated requests never touch the limiter or DB |
| Key is per-user | `route.ts:37` `createLimiter.check(\`mood:${userId}\`)` where `userId = session.user.id` (`:36`) | one user's bucket cannot be drained by another; no request-controlled key ⇒ no IDOR / cross-user lockout |
| Namespace isolated | key prefix `mood:` vs `import:` / `feedback` / `delete-account` keys (`rate-limit.ts` callers) | no shared-bucket collisions |
| 429 semantics | `route.ts:38-43` returns `{error:"Too many requests", retryIn}` with status 429 | correct; `retryIn` is numeric, no user data |
| Stored safely | `rate-limit.ts:29-42` parameterised `INSERT ... ON CONFLICT` into `ApiRateLimit(key text PK, count, resetAt)`; no string concatenation | no injection; key is an opaque id, not PII |
| Key length guard | `rate-limit.ts:19-21` trims and rejects empty / >512 chars | safe |
| No break to validation / 201 | limiter precedes JSON parse (`:45-55`) and create (`:57-62`); success path returns 201 with `newlyUnlocked` (`:66-72`) | auth, validation, 201 semantics unchanged |

**Residual:** invalid payloads and retries consume the same 60/min bucket; a user can only
throttle **themselves**, and it auto-resets within 60 s. Sustained 60/min still grows rows
and each write still does O(n) achievement work, but the unbounded burst is gone and the
cap matches the project's other write endpoints. Logged as INFO, non-blocking.

**Status: CLOSED (MEDIUM → resolved).**

---

## Findings

| ID | Severity | Finding | Status |
|----|----------|---------|--------|
| **F-01** | MEDIUM → **resolved** | Unthrottled `POST /api/mood-entries` + per-write O(n) achievement recompute. Fixed by per-user 60/min limiter applied after auth (`route.ts:6,13,36-43`). | **CLOSED** |
| **F-01r** | INFO | Invalid/retried saves consume the same self-only bucket; sustained 60/min still grows rows and pays O(n) per write. Auto-resets ≤60 s; no cross-user effect. | accepted note |
| **F-02** | WARNING (unregistered flag) → **resolved** | Entry-count achievements (`first-entry`, `double-digits`, `half-century`, `century`) now derive from `distinctDays` (`lib/achievements.ts:62-65`, `lib/achievement-progress.ts:27-30`), so 25 logs on one day advance them by 1 day, not 25. Copy updated (`types/achievements.ts:28-29,37-38,46-47`); test `tests/achievement-progress.test.ts:16-25`. | **CLOSED (entry-count)** |
| **F-02r** | INFO | `mood-explorer` / `weather-watcher` still count distinct moods/weathers across all rows, so variety can be earned in one day (intended exploration semantics). `reflection-king` counts non-empty reflection fields, so it needs actual written text. `activity-diver` needs 5+ activities in one entry. None are entry-count milestones. | accepted note |
| **F-03** | INFO | Import still honours caller-supplied `id`, `createdAt`, `updatedAt` (`mood-validation.ts:95-121,177-201`). Id-only conflicts are the sole boundary; id squatting / future timestamps on own rows possible, no cross-user overwrite, cuids unguessable. Pre-existing. | note |
| **F-04** | INFO | DROP uses an unqualified index name and relies on `search_path`; consistent with `db push`. | note |

No HIGH or CRITICAL findings. No open BLOCKER.

---

## F-02 Re-Check (2026-12-05)

**Original finding:** entry-count milestones counted rows, so many logs in one day
farmed `first-entry`, `double-digits`, `half-century`, `century`; `mood-explorer`
was also reachable in one day.

**Fix verified in code:**

| Property | Evidence | Result |
|----------|----------|--------|
| Distinct-day aggregate | `lib/achievements.ts:62-65` `COUNT(DISTINCT COALESCE("localDate", to_char("date"::date,'YYYY-MM-DD'))) AS "distinctDays"` | present |
| Mapping | `lib/achievement-progress.ts:27-30` maps all four entry milestones to `distinctDays`; streak/exploration/reflection keys unchanged (`:31-40`) | correct |
| Legacy fallback | `COALESCE` uses `localDate` when set, else the stored `date`; `"date"` is `timestamp(3)`, so `::date` truncates the same wall-clock day app code uses | correct |
| No de-unlock regression | `lib/achievements.ts:105-106` `progress = Math.max(record.progress, computed)` preserves prior progress | safe |
| Copy | `types/achievements.ts:28-29,37-38,46-47` — "Log on N different days" | updated |
| Test | `tests/achievement-progress.test.ts:16-25` — 25 rows / 1 day ⇒ all four entry milestones = 1 | proves non-farming |
| Runner gate | `npm test` (includes `tests/*.test.ts`) exits 0; `npm run typecheck` exit 0 | pass |

**Reported UAT:** live user with 122 entries / 120 distinct days (consistent with
2 same-day logs).

**Residual (INFO, non-blocking):**
- `mood-explorer` and `weather-watcher` are content-diversity badges and still count
  distinct mood/weather values across rows, so they can be earned in one day. This is
  intended "exploration" semantics, not an entry-count milestone.
- `reflection-king` sums non-null reflection fields, so it requires actual written
  reflections; empty extra logs cannot advance it.
- `activity-diver` requires 5+ activities in a single entry.
- Pre-existing farmed progress is not clawed back (`Math.max`), deliberately avoiding a
  regression for already-unlocked users.

**Status: CLOSED for entry-count milestones.**

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|-----------|-----------|-------------|------|
| R-01 | T-11-03 | Backfill output shows only operator-visible userId/date/counts; no credentials. | phase 11 plan | 2026-12-05 |
| R-02 | T-11-10 | Per-row `id`/`createdAt` is sufficient provenance for a personal diary. | phase 11 plan | 2026-12-05 |
| R-03 | T-11-12 | Calendar queries are session-scoped; no new query surface. | phase 11 plan | 2026-12-05 |
| R-04 | T-11-20 | Docs contain behaviour descriptions only. | phase 11 plan | 2026-12-05 |
| R-05 | T-11-SC | Official throwaway `postgres:16` container, no project secrets, removed after proof. | phase 11 plan | 2026-12-05 |
| R-06 | F-01 | **Closed** — POST is now rate-limited per user; no longer accepted as residual risk. | verifier (re-check) | 2026-12-05 |
| R-07 | F-02 | **Closed** — entry-count milestones now use distinct logged days; residual exploration-badge notes are intentional semantics (F-02r). | verifier (re-check) | 2026-12-05 |

---

## Security Audit Trail

| Audit Date | Threats Total | Fully Closed | Partial | Blocking Open | Run By |
|------------|---------------|--------------|---------|---------------|--------|
| 2026-12-05 | 22 | 21 | 1 (T-11-08) | 0 | gsd-secure-phase (verifier) |
| 2026-12-05 | 22 | 22 | 0 | 0 | gsd-secure-phase (F-01 re-check) |
| 2026-12-05 | 22 | 22 | 0 | 0 | gsd-secure-phase (F-02 re-check) |

Targeted verification run: `npx tsx --test tests/import-duplicate.test.ts tests/analytics-multilog.test.ts tests/calendar-aggregate.test.ts tests/stats.test.ts` → **24 pass, 0 fail**.

---

## Verdict

**PASS.** 22/22 threats closed; 0 HIGH/CRITICAL; 0 blocking.

- F-01 is **closed**: `POST /api/mood-entries` now enforces a per-user 60/min limit after
  authentication and before parsing, returning 429 with `retryIn`. Auth (401), validation
  (400), and 201 create semantics are unchanged; the key is derived from the session user,
  so there is no IDOR and no cross-user lockout.
- The uniqueness removal remains non-destructive and idempotent; no cross-user overwrite
  path; no deleted rows; no new unauthenticated surface.
- F-02 is **closed for entry-count milestones**: progress derives from distinct
  `localDate` days, so same-day logs cannot advance `first-entry`/`double-digits`/
  `half-century`/`century` beyond one day.
- Remaining items are non-blocking INFO notes: F-02r (exploration badges keep
  content-diversity semantics; reflection-king needs real text), F-01r, F-03, F-04.

No source files modified; nothing committed.

---

## Sign-Off

- [x] All threats from `11-01..11-05` `<threat_model>` blocks are accounted for (22/22)
- [x] Each threat verified by its declared disposition
- [x] `## Threat Flags` in all summaries read (all reported "None")
- [x] Accepted risks documented in Accepted Risks Log
- [x] F-01 re-checked against implemented code and closed
- [x] F-02 re-checked: entry-count milestones use distinct days; closed
- [x] Implementation files never modified
- [x] `block_on: high` satisfied (0 blocking findings)
