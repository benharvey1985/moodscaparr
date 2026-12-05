---
phase: 10
slug: product-grade-brand-accessibility-and-correctness-hardening
status: verified
threats_open: 0
threats_total: 38
asvs_level: 1
created: 2026-12-05
reaudited: 2026-12-05
---

# Phase 10 — Security Verification

> Retroactive verification that every threat declared in the `10-*-PLAN.md` `<threat_model>` blocks is actually mitigated in the executed code. Documentation and intent are not accepted as evidence.
>
> **Re-audit 2026-12-05:** prior FAIL (T-10-07 open; F-01/F-02/F-03) re-checked against the applied fixes. Verdict now **PASS**.

---

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| client → proxy | every non-static path including dotted API paths |
| client → API handlers | untrusted JSON bodies, query params, import files |
| route → Postgres | session-scoped queries; import transaction; achievement raw SQL |
| admin UI → admin API | role-gated user/settings/invite mutations |
| analytics → UI | stats may be null; fixed error copy |
| runtime error → UI | error objects may contain internal detail |
| container start → Postgres | `db push` then partial-unique-index `db execute`, fail-closed |

---

## Threat Register — Verification

| Threat ID | Category | Component | Disposition | Evidence (actual code) | Status |
|-----------|----------|-----------|-------------|------------------------|--------|
| T-10-01 | Tampering | `app/globals.css` tokens | accept | Static in-repo token values; no user input path. R-01 | closed |
| T-10-02 | Spoofing | Font delivery | mitigate | `app/layout.tsx:2` — `next/font/google` (build-time self-host) | closed |
| T-10-03 | Info disclosure | Sidebar/accent tokens | accept | Colour values only. R-02 | closed |
| T-10-04 | Info disclosure | analytics streak query | mitigate | `app/api/analytics/route.ts:40-43` — `where: { userId: session.user.id }` | closed |
| T-10-05 | Tampering | `range` param | mitigate | `app/api/analytics/route.ts:10,19-21` — `RANGES` Set → 400 before query | closed |
| T-10-06 | DoS | unfiltered streak query | accept | Single-user, two-column read. R-03 | closed |
| T-10-07 | Tampering | import duplicate-day path | mitigate | **Re-audit PASS.** Guard: `lib/api/import-plan.ts:8-24`, `app/api/user/import/route.ts:89-138`, advisory lock line 90. DB: `entrypoint.sh:15-20` runs `prisma db execute --file prisma/sql/moodentry-localdate-unique.sql`; SQL (`:10`) = `CREATE UNIQUE INDEX IF NOT EXISTS "MoodEntry_userId_localDate_key" … WHERE "localDate" IS NOT NULL`. `isValidDateOnly` (`lib/dates.ts:1-14`) is canonical (`^\d{4}-\d{2}-\d{2}$` + round-trip), so no alternate-string bypass. Runtime proof (reported): index present with predicate, duplicate insert rejected. | closed |
| T-10-08 | DoS | unvalidated `date` | mitigate | `lib/mood-validation.ts:88-99,116-121`; parsed before transaction (`import/route.ts:84-89`) | closed |
| T-10-09 | Info disclosure | id-based import lookup | mitigate | `lib/api/import-plan.ts:16-20` — foreign `userId` ⇒ `conflict` | closed |
| T-10-10 | Tampering | schema push | mitigate | **Re-audit PASS.** `entrypoint.sh:8` `prisma db push` with **no** `--accept-data-loss`; non-interactive destructive change fails closed. R-04 note on docs. | closed |
| T-10-11 | Tampering | toast message rendering | accept | No `dangerouslySetInnerHTML` in `app/`, `components/`, `lib/`. R-05 | closed |
| T-10-12 | DoS | toast timer registry | accept | Bounded, cleared on unmount. R-06 | closed |
| T-10-13 | Spoofing | error toast announcement | mitigate | `components/ui/toast.tsx:25` — `role={variant === "error" ? "alert" : "status"}` | closed |
| T-10-14 | EoP | `proxy.ts` matcher | mitigate | `proxy.ts:82-85` — path-end extension list only; dotted `/api/...` matches. `auth(?:/|$)` boundary applied; residual `api/auth` note F-02 | closed |
| T-10-15 | EoP | `GET /api/admin/settings/[key]` | mitigate | `app/api/admin/settings/[key]/route.ts:17-20` — session + admin else 403 | closed |
| T-10-16 | Spoofing | invite code generation | mitigate | `invite-codes/route.ts:44` `randomBytes(8)`=64-bit; `expiresAt` `Date.parse` refine 12-15 | closed |
| T-10-17 | DoS | malformed JSON / pagination | mitigate | `lib/http.ts:3-27` 400 on parse error/null/array/primitive; adopted invite:35/settings:37/profile:40/feedback:29; `parsePositiveInt` + `MAX_PAGE=10000` (`admin/users/route.ts:6-22`) | closed |
| T-10-18 | DoS | achievement/save path | mitigate | `lib/achievements.ts:48-97` — one `$queryRaw` aggregate + two-column `findMany` | closed |
| T-10-19 | Info disclosure | admin stats aggregate | accept | `admin/stats/route.ts` counts/percentages only. R-07 | closed |
| T-10-20 | Tampering | raw SQL in achievements | mitigate | `lib/achievements.ts:65-85` — Prisma tagged-template; `${userId}`/`${timezone}` parameterised; double `AT TIME ZONE` | closed |
| T-10-21 | Info disclosure | dashboard/history error text | mitigate | `dashboard/error.tsx:34-39`, `history/error.tsx:34-39` — fixed copy; console only | closed |
| T-10-22 | Spoofing | skip link target | mitigate | `components/app-layout-client.tsx:34` — `<main id="main" tabIndex={-1}>`; `app/auth/layout.tsx:10-11` | closed |
| T-10-23 | Tampering | error query string rendering | accept | React-escaped static copy. R-08 | closed |
| T-10-24 | Info disclosure | analytics/calendar error text | mitigate | `app/error.tsx:22-33`, `admin/error.tsx` — fixed copy; no `error.message` | closed |
| T-10-25 | Tampering | chart colour literals | mitigate | `components/analytics/trends-tab.tsx` — `var(--chart-N)`/`var(--border)` only | closed |
| T-10-26 | Spoofing | empty-state messaging | mitigate | `components/analytics/overview-tab.tsx:77,126` | closed |
| T-10-27 | Tampering | profile form values | accept | Server Zod authority `user/profile/route.ts:9-14`. R-09 | closed |
| T-10-28 | Info disclosure | field error text | accept | Validation messages only. R-10 | closed |
| T-10-29 | Spoofing | wizard action hierarchy | mitigate | `step-context.tsx:134-135`, `step-reflection.tsx:46-47` — Back outline, Next/Save primary | closed |
| T-10-30 | EoP | admin row actions | mitigate | `admin/users/[id]/route.ts:53-56,158-161`; all `/api/admin/*` self-guard | closed |
| T-10-31 | Info disclosure | auth error copy | mitigate | `app/auth/login/page.tsx:70-76` — generic "Invalid email or password" | closed |
| T-10-32 | Spoofing | admin labels | mitigate | `components/admin/user-table.tsx:122` per-user `aria-label` | closed |
| T-10-33 | Info disclosure | error UI | mitigate | `app/error.tsx:17-19`, `global-error.tsx:15-17` — console; fixed copy | closed |
| T-10-34 | Tampering | global error inline HTML | accept | Static markup, no user input. R-11 | closed |
| T-10-35 | Spoofing | retry control | mitigate | `app/error.tsx:28` shared `Button` | closed |
| T-10-36 | Tampering | `DELETE /api/seed` | mitigate | `seed/route.ts` GET admin (29-40) + POST admin (42-49); **no DELETE**. R-12 | closed |
| T-10-37 | Tampering | seed constants | mitigate | `seed/route.ts:5` single import from `types/mood` | closed |
| T-10-38 | Info disclosure | export header | accept | `mood-entries/export/route.ts:14-15,75` — scoped to `session.user.id`. R-13 | closed |

---

## Findings — Re-Audit Resolution

| ID | Prior Severity | Status after fix | Evidence / residual |
|----|----------------|------------------|---------------------|
| F-01 | HIGH | **CLOSED** | `entrypoint.sh:8` drops `--accept-data-loss`; runs `db push` only. Destructive schema changes now fail closed in non-interactive mode. |
| F-01 (index) | HIGH | **CLOSED** | `entrypoint.sh:15-20` applies `prisma/sql/moodentry-localdate-unique.sql` **after every** `db push` (which drops it) and `exit 1` on failure with duplicate-row hint. Correct order; index present before `exec node server.js`. |
| F-02 | LOW | **PARTIALLY CLOSED** | `auth(?:/|$)` boundary applied (`proxy.ts:84`) — the page `/authors`/`/authentication` footgun is closed. Residual: `api/auth` and `api/health` alternatives still lack `(?:/|$)` (see R-14). Not currently exploitable: all `/api/auth/*` are intentionally public; `/api/health` is intentionally public; no route begins with `api/auth…`/`api/health…` except those. |
| F-03 | LOW | **CLOSED** | `admin/users/route.ts:11,21` — `MAX_PAGE=10000`; `skip=(page-1)*limit ≤ 999,900` within `int4`. |

### New checks on the entrypoint / `db execute` sequence (no regression)
- **Fail-closed:** both `db push` (`entrypoint.sh:8-11`) and `db execute` (`15-20`) are `if ! …; then exit 1`; `set -euo pipefail`.
- **No destructive flag:** no `--accept-data-loss` in executable code or docs (only the explanatory comment at `entrypoint.sh:7`).
- **Index not bypassed:** canonical `localDate` (`lib/dates.ts:1-14`) + idempotent `IF NOT EXISTS`; predicate `localDate IS NOT NULL`; applied pre-start; user-facing writes (create/update/import) always set `localDate`.
- **Startup failure modes:** missing `DIRECT_URL` or duplicate rows → non-zero exit → `restart: unless-stopped` crash-loop (fail-closed, availability cost only). The duplicate hint references `scripts/`/`tsx`, absent from the runner image (F-04, operational).
- **SQL availability:** `prisma/sql/` is inside the copied `prisma/` tree in the runner stage; `prisma.config.ts` copied; `db execute` reads `DIRECT_URL` from config (Prisma 7, no `--schema`).

---

## Residual / Informational Findings

| ID | Severity | Finding |
|----|----------|---------|
| F-02 (residual) | LOW | `proxy.ts:84` `api/auth` and `api/health` remain prefix matches (no `(?:/|$)`). Latent bypass only if a future route begins with those strings. Logged R-14. |
| F-04 | INFO | Docs are aligned to the non-destructive flow — no `--accept-data-loss` remains in docs/README. Runner image lacks `scripts/`+`tsx`, so the duplicate-row hint must be run from a dev checkout. Operational only. |
| F-05 | INFO | `lib/rate-limit.ts` intentionally no longer deletes expired rows (deferred cron). Per-user/IP/email keys grow unbounded (notably public invite routes). Accepted operational debt. |
| F-06 | INFO | Matcher still excludes any path ending `.map`/`.txt`; Next routing won't map these to handlers and handlers self-guard. Note only. |
| F-07 | INFO | `seed/route.ts` writes entries without `localDate` (NULL), so seeded rows are outside the partial index. Admin-only, one-time, distinct days; not a T-10-07 path. |

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|-----------|-----------|-------------|------|
| R-01 | T-10-01 | Static tokens; no user input. | phase 10 plan | 2026-12-05 |
| R-02 | T-10-03 | Non-sensitive colour values. | phase 10 plan | 2026-12-05 |
| R-03 | T-10-06 | Two-column single-user read, low-volume self-host. | phase 10 plan | 2026-12-05 |
| R-04 | T-10-10 | Fail-closed `db push`; docs aligned with the non-destructive flow (F-04 operational note). | verifier | 2026-12-05 |
| R-05 | T-10-11 | React escaping; no `dangerouslySetInnerHTML`. | phase 10 plan | 2026-12-05 |
| R-06 | T-10-12 | Bounded toast timers cleared on unmount. | phase 10 plan | 2026-12-05 |
| R-07 | T-10-19 | Admin stats expose only aggregates. | phase 10 plan | 2026-12-05 |
| R-08 | T-10-23 | Static React-escaped copy. | phase 10 plan | 2026-12-05 |
| R-09 | T-10-27 | Server Zod is authoritative. | phase 10 plan | 2026-12-05 |
| R-10 | T-10-28 | Validation messages only. | phase 10 plan | 2026-12-05 |
| R-11 | T-10-34 | Static global-error markup. | phase 10 plan | 2026-12-05 |
| R-12 | T-10-36 | Seed GET/POST admin-gated; destructive DELETE removed. | phase 10 plan | 2026-12-05 |
| R-13 | T-10-38 | Export count scoped to the authenticated user. | phase 10 plan | 2026-12-05 |
| R-14 | F-02 residual | `api/auth`/`api/health` prefix exclusions; no current affected route; revisit if a new route shares those prefixes. | verifier | 2026-12-05 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-05 | 38 | 37 | 1 | gsd-secure-phase (verifier) |
| 2026-12-05 | 38 | 38 | 0 | gsd-secure-phase (re-audit after fixes) |

---

## Verdict

**PASS — 38/38 threats closed; no HIGH/CRITICAL findings open.**

- T-10-07 fully closed: the declared DB partial unique index is now applied by `entrypoint.sh` after every `db push`, fails closed on duplicate rows, and is verified present with the `WHERE localDate IS NOT NULL` predicate. The canonical `localDate` format prevents string-variant bypass.
- F-01 closed (no destructive flag; index wired, fail-closed).
- F-02 closed for the page-route vector; residual LOW only for unbounded `api/auth`/`api/health` prefixes (documented R-14, non-exploitable today; `block_on: high` not triggered).
- F-03 closed (`MAX_PAGE=10000`).
- INFO items (F-04/F-05/F-06/F-07) are operational/doc notes, not threats.

No source files modified; nothing committed.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter
