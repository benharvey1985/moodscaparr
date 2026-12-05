---
phase: 10-product-grade-brand-accessibility-and-correctness-hardening
plan: 05
subsystem: api
tags: [security, auth, proxy-matcher, zod, prisma, nextjs]

# Dependency graph
requires:
  - phase: 09 (prior hardening work)
    provides: existing proxy auth guard and admin role checks
provides:
  - "shared readJson request-body helper returning 400 instead of throwing"
  - "static-extension-only proxy matcher exclusion so dotted API paths are authenticated"
  - "handler-level admin guard on GET /api/admin/settings/[key]"
  - "validated admin pagination and invite expiry; 64-bit invite codes"
affects: [any future plan touching proxy matcher, admin API routes, or request-body parsing]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "readJson(request) -> { ok: true, data } | { ok: false, response } for JSON bodies"
    - "parsePositiveInt(value, fallback) for query params before Prisma"

key-files:
  created:
    - lib/http.ts
    - tests/http.test.ts
  modified:
    - proxy.ts
    - app/api/admin/settings/[key]/route.ts
    - app/api/admin/invite-codes/route.ts
    - app/api/admin/users/route.ts
    - app/api/user/profile/route.ts
    - app/api/feedback/route.ts

key-decisions:
  - "readJson rejects null, arrays, and primitives with 400 (not just parse errors) so handlers always get a plain object"
  - "Proxy matcher excludes only real static extensions at path end; dotted API paths now pass through auth"
  - "Admin settings PUT validates value with a zod union (string|number|boolean) instead of String(body.value)"

patterns-established:
  - "JSON body handling: `const body = await readJson(request); if (!body.ok) return body.response`"
  - "Admin GET handlers carry the same session + role guard as their mutations"

requirements-completed: [SEC-01, SEC-02, API-01, API-02, API-03]

# Metrics
duration: 20min
completed: 2026-12-05
---

# Phase 10 Plan 05: Security Hardening and API Input Validation Summary

**Dotted-path auth bypass closed and malformed/null JSON plus non-numeric pagination now return 400 instead of 500 across admin and user routes**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-12-05T10:03:00Z (approx.)
- **Completed:** 2026-12-05T10:23:18Z
- **Tasks:** 3
- **Files modified:** 8 (2 created, 6 modified)

## Accomplishments
- Added `readJson` and adopted it in invite-code POST, settings PUT, profile PUT, and feedback POST.
- Replaced the proxy `.*\..*` exclusion with a static-extension alternation; `/api/admin/settings/<key.with.dot>` now runs through the auth proxy while `/favicon.svg` and `/app-icon.svg` are skipped.
- Added the session + `role === "admin"` guard to `GET /api/admin/settings/[key]` (previously unguarded at the handler).
- Admin user pagination uses `parsePositiveInt` (fallbacks 1/20, limit clamped to 100) so Prisma never receives `NaN`.
- Invite codes use `randomBytes(8)` (16 hex chars, 64 bits) and `expiresAt` is validated via `Date.parse`, returning 400 for `"nope"`.

## Task Commits

Per user override (AGENTS.md requires confirmation before commit), no commits were made. All edits are left uncommitted in the working tree.

1. **Task 1: Add shared readJson and adopt it in four routes** - uncommitted
2. **Task 2: Tighten the proxy matcher and guard admin settings GET** - uncommitted
3. **Task 3: Validate admin pagination, invite expiry, and invite entropy** - uncommitted

## Files Created/Modified
- `lib/http.ts` - `readJson` helper: 400 on malformed JSON, null, array, or primitive body
- `tests/http.test.ts` - node:test coverage for `readJson` 400/ok paths
- `proxy.ts` - matcher excludes only `ico|png|jpg|jpeg|svg|gif|webp|css|js|mjs|map|txt|woff|woff2|ttf|otf` at path end
- `app/api/admin/settings/[key]/route.ts` - GET admin guard; PUT uses `readJson` + zod value union
- `app/api/admin/invite-codes/route.ts` - `readJson`, expiry refinement, `randomBytes(8)`
- `app/api/admin/users/route.ts` - `parsePositiveInt` for `page`/`limit`
- `app/api/user/profile/route.ts` - `readJson` adoption
- `app/api/feedback/route.ts` - `readJson` adoption

## Decisions Made
- `readJson` returns the typed 400 `NextResponse` itself so call sites are one line, matching the plan's `body.response` contract.
- Settings PUT rejects a missing `value` (zod union) rather than persisting `"undefined"`.
- Added `tests/http.test.ts` because the plan's curl checks need a running server + admin session; the unit test proves the 400 behaviour directly.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added a unit test for `readJson`**
- **Found during:** Task 1
- **Issue:** Plan verification for null/malformed bodies is curl-based and requires a live server with an admin session, which is unavailable in this execution environment.
- **Fix:** Added `tests/http.test.ts` exercising malformed JSON, null, array, primitive, and valid-object bodies.
- **Files modified:** tests/http.test.ts (new)
- **Verification:** `npm test` → 57/57 pass.
- **Committed in:** uncommitted (user override)

---

**Total deviations:** 1 auto-fixed (blocking)
**Impact on plan:** Test-only addition; no production behaviour change, no scope creep.

## Issues Encountered
- `npm run lint` cannot complete in this environment: `import('eslint-config-next/core-web-vitals')` hangs indefinitely (verified with a 25s alarm; `eslint --version` and `eslint/config` import succeed). Multiple concurrent eslint processes across the repo were idle at 0% CPU, so this is a pre-existing environment/dependency problem, not caused by these edits. Lint is therefore unverified; `tsc --noEmit` and the test suite pass.

## Verification Results

| Check | Result |
|-------|--------|
| Task 1: no `await request.json()` in four handlers + `readJson` exported | PASS |
| Task 2: `.*\..*` absent + settings route has ≥2 `Forbidden` guards | PASS |
| Task 3: `Number.isInteger`, `randomBytes(8)`, `Date.parse(value)` present | PASS |
| `rm -rf .next && npm run typecheck` | PASS (no output/errors) |
| `npm test` | PASS 57/57 |
| `npm run lint` | BLOCKED (eslint-config-next import hangs; pre-existing) |
| Compile-check of matcher via `next/dist/compiled/path-to-regexp` | PASS; `PROXY` for dotted settings paths, `SKIP` for `/favicon.svg`, `/app-icon.svg`, `.css`, `_next/static/*.js` |
| curl checks | NOT RUN - no running server/session in this environment |

## Threat Model Coverage
- T-10-14 (matcher EoP): mitigated — static-extension-only exclusion.
- T-10-15 (unguarded settings GET): mitigated — handler-level admin guard.
- T-10-16 (weak invite entropy): mitigated — 64-bit codes.
- T-10-17 (malformed input DoS): mitigated — `readJson` 400s and `parsePositiveInt` fallbacks.

## Known Stubs
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- SEC-01, SEC-02, API-01, API-02, API-03 implemented; ready for phase human-verify.
- Before committing: run `npm run lint` once the eslint-config-next hang is resolved (or accept scoped lint), and optionally the curl checks against a running instance.
- Confirm-before-commit step remains with the user per AGENTS.md.

## Self-Check: PASSED

- `lib/http.ts` exists; exports `readJson`.
- `tests/http.test.ts` exists and passes.
- All task-level automated verifies exited 0.
- Typecheck and tests pass; lint blocked by pre-existing environment hang (documented above).
- No commits made (user override).

---
*Phase: 10-product-grade-brand-accessibility-and-correctness-hardening*
*Completed: 2026-12-05*
