# Ponytail audit — Moodscaparr

**What this repo does:** A Next.js 16 mood-diary app (App Router, `proxy.ts` middleware, better-auth sessions, Prisma + Postgres). Users log one mood per local day via a quick-log or 3-step wizard, view history/calendar/analytics, unlock achievements, and export/import JSON + CSV. Admins manage users, invite codes, SSO env flags, and seed data.

**Assumed load:** Self-hosted, single instance, low-to-moderate concurrency — tens to low hundreds of users, a Postgres instance with the app. I judged "too slow" and "race" findings against that, not hyperscale SaaS.

**Scope:** Read the API routes, `lib/*`, hooks, and the logic-bearing components. `npm test` passes (41 tests). `npm run typecheck` currently fails, but only on duplicate generated files under `.next/types/` (`cache-life.d 2.ts`, `routes.d 2.ts` — copy artifacts of synced build output, not app source). Clean `.next/` and rerun before trusting a clean typecheck.

---

## Must fix

### 1. Analytics streak is computed from the range-filtered rows, so it is wrong for 7d/30d/90d
`app/api/analytics/route.ts:36-48`

**Fails when:** a user on a 40-day streak opens Analytics with `range=7d`. Line 39 filters the query to the last 7 days, then line 45 feeds only those rows to `computeStreak`, which returns `current ≤ 7, longest ≤ 7`. The Overview KPI ("Flame") shows a fake 7-day best. Same for 30d/90d. Line 47 also passes hard-coded `"UTC"` instead of the user's `timezone`, so `today` is off by a day near local midnight.

**Fix:** compute the streak from an unfiltered date-only query (or just reuse `/api/stats`), and pass `timezone`:
```ts
const streakRows = await prisma.moodEntry.findMany({
  where: { userId: session.user.id },
  select: { localDate: true, date: true },
})
const streak = computeStreak(streakRows, timezone)
```
Keep the range filter for the averages/frequency/best-worst stats only.

### 2. JSON/CSV import can create a second entry for an existing day; the calendar then silently drops one
`app/api/user/import/route.ts:95-117` · `components/calendar/calendar-data.ts:46` · `prisma/schema.prisma:80-106`

**Fails when:** the user already has an entry for `2026-05-01` and imports a `version: "1.0"` export (entries have no `id`). The import only checks `entry.id`; with no id it goes straight to `tx.moodEntry.create` (line 110), producing two rows with the same `userId, localDate`. The schema has a non-unique `@@index([userId, localDate])` (line 104). Result: `indexEntriesByLocalDate` keeps the first and hides the second (`if (index.has(...)) continue`), the dashboard shows an arbitrary one via `entries.find`, and analytics counts both. The user sees a day they logged "disappear" from the calendar.

**Caveat:** `components/settings/data-import.tsx:115` explicitly says "Date/category duplicates are preserved", so this may be a deliberate prior decision. Even so, the rest of the app (POST returns 409, PUT rejects duplicate dates) treats one-entry-per-day as an invariant, and a hidden duplicate is a data-integrity bug.

**Fix:** inside the import loop, skip/flag when a row already exists for `(userId, localDate)`:
```ts
const clash = await tx.moodEntry.findFirst({
  where: { userId, localDate: normalized.localDate },
  select: { id: true },
})
if (clash) { conflicts++; continue }
```
And add a partial unique index (`@@unique([userId, localDate])` is not possible while `localDate` is nullable; use a raw `CREATE UNIQUE INDEX ... WHERE "localDate" IS NOT NULL` in a migration) so it can never recur.

### 3. Auth middleware is skipped for any path containing a dot, and `admin/settings` GET has no handler-level auth
`proxy.ts:82-85` · `app/api/admin/settings/[key]/route.ts:7-14`

**Fails when:** `GET /api/admin/settings/<key-with-a-dot>` reaches the handler with **no session check at all**. The matcher `/((?!api/auth|auth|api/health|...|.*\..*).*)` excludes every path that contains a `.`, so the proxy never runs `getServerSessionDetails` / the admin-role check. The GET handler (lines 7-14) reads `appSetting` and returns it with no auth (the PUT at line 20 has it). Today no `AppSetting` key contains a dot (`first_admin_claim`, `invite_only`, `password_reset_health`), so nothing leaks yet — but any future key with a dot is world-readable, and the mismatch (PUT guarded, GET not) is a standing trap.

**Fix:** (a) add `getServerSession()` + admin-role check to the GET handler; (b) tighten the matcher to exclude only real static extensions, e.g. `\(?:ico|png|jpg|jpeg|svg|gif|webp|css|js|map|txt|woff2?)$` instead of `.*\..*`.

---

## Should fix

### 4. Admin user list crashes (500) on a non-numeric `page`/`limit`
`app/api/admin/users/route.ts:14-15` — `parseInt("abc")` → `NaN`, and `Math.max(1, NaN)` is `NaN`; Prisma then receives `skip: NaN` / `take: NaN` and throws. `GET /api/admin/users?page=abc` → 500. Mirror the validated helper already used in `app/api/mood-entries/search/route.ts:8-11` (check `Number.isFinite` before `Math.max`/`Math.min`). Admin-only, but it's a crash on user-controllable input.

### 5. Invite creation crashes (500) on an invalid `expiresAt`, and unguarded `request.json()`
`app/api/admin/invite-codes/route.ts:11,31,44` — `expiresAt: z.string().optional()` accepts `"nope"`, then `new Date("nope")` is `Invalid Date` and Prisma throws. `POST {"expiresAt":"nope"}` → 500 instead of 400. Also line 31 calls `request.json()` with no try/catch, so malformed JSON → 500. Fix: `.refine(v => !Number.isNaN(Date.parse(v)))` (as `admin/users/[id]/route.ts:25-28` already does) and wrap the JSON read.

### 6. Imported `date` is not validated; a garbage value 500s the whole chunk
`lib/mood-validation.ts:97` (`date: z.string().min(1)`) · `app/api/user/import/route.ts:96`

**Fails when:** an entry has no `localDate` and `date: "garbage"`. `normalizeImportedEntry` calls `utcDateOnly("garbage")`, which throws `RangeError` inside the transaction → 500, rolling back up to 500 entries. `createdAt`/`updatedAt` are validated (`optionalDateTimeSchema`), but `date` is not. Fix: validate `date` with the same date/ISO refinement so the whole request fails as a 400 before the transaction.

### 7. Invite codes are only 32 bits
`app/api/admin/invite-codes/route.ts:38` — `randomBytes(4).toString("hex")` = 8 hex chars = 32 bits. With a public registration endpoint, a distributed attacker can grind these (the per-IP/per-email limiter slows but does not prevent it). Fix: `randomBytes(8)` (16 hex chars, 64 bits) — still typeable, meaningfully safer.

### 8. Every mood write reads the user's entire entry history
`lib/achievements.ts:47-69` (called by POST, PUT, and import) — `tx.moodEntry.findMany({ where: { userId } })` with nine columns, then all progress is computed in JS. At a few thousand entries this turns each log into a full-history scan. Fix: use `count()` and `groupBy` for the milestones/exploration badges, and load only `{ localDate, date }` for the streak; you don't need reflections/activities/createdAt for every row unless that badge is still locked.

### 9. Admin dashboard loads every mood entry into memory
`app/api/admin/stats/route.ts:23,35-43` — `findMany({ select: { category, userId } })` pulls the whole `MoodEntry` table to compute four counts. Fix: `prisma.moodEntry.groupBy({ by: ["category"], _count: true })` plus `count()` for the total.

### 10. Rate limiter runs a table-wide DELETE on every request
`lib/rate-limit.ts:27` — each `check()` executes `DELETE FROM "ApiRateLimit" WHERE "resetAt" < now`, so every mood log, feedback submit, import, and delete-account request scans the whole limiter table. At low scale it's tolerable, but it's needless write amplification. The `ON CONFLICT` upsert already resets an expired key's count; delete only on expiry for the current key, and clean stale rows from a cron instead.

### 11. The riskiest logic has no tests
`tests/` covers `admin-guards, csv, dates, invites, lane-c-data, mood-validation, session-cleanup, stats` — but not the two spots most likely to break: the **import route** (finding 2 — duplicate-day behaviour is untested and the UI text contradicts the rest of the app) and the **analytics route** (finding 1 — a test with a >range streak would have caught it). Add one test each; both are cheap pure-ish assertions.

### 12. Several handlers call `request.json()` unguarded → 500 on bad input
`app/api/admin/invite-codes/route.ts:31`, `app/api/admin/settings/[key]/route.ts:26` (also `String(body.value)` throws on a `null` body), `app/api/user/profile/route.ts:39`, `app/api/feedback/route.ts:28`. Malformed JSON or a `null` body produces a 500 instead of a 400. Fix: one small `readJson(request)` helper returning `{ ok, data }` and reuse it (most other routes already do this inline).

---

## Nice to have (lean)

### 13. Dead duplicate health route
`src/app/api/health/route.ts` is byte-identical to `app/api/health/route.ts:1-27`. Next resolves root `app/`, so the entire `src/app/api/health` file is never served. Delete it. **-27 lines.**

### 14. Unused `fetchAllEntries` that also can't work
`lib/api/history.ts:32-38` is never imported (grep: only its own definition). It requests `/api/mood-entries?limit=1000`, but that route ignores `limit` and hard-caps at `take: 50` (`app/api/mood-entries/route.ts:12-25`). Delete the function (or implement `limit` if a caller is actually wanted). **-7 lines.**

### 15. `X-Entry-Count` is never set; the client branch that reads it is dead
`components/history/csv-export.tsx:29` reads `X-Entry-Count`, but `app/api/mood-entries/export/route.ts` never sets it, so the code always falls back to `countCsvEntries(blob.text())`. Either set the header (one line, avoids re-reading the blob) or drop the header branch. **-~5 lines.**

### 16. Seed mood/activity/weather constants are copied instead of imported
`app/api/seed/route.ts:6-44` and `prisma/seed.ts:4-42` both redefine `MOODS`, `ACTIVITIES`, `WEATHERS`, `SLEEP_QUALITIES` that already live in `types/mood.ts`. They match today, but if a mood list changes, the seed's `moodIndex` can fall outside the canonical list and seed invalid entries. Import from `types/mood.ts`. **-~55 lines** and removes a drift bug.

### 17. Unreferenced destructive seed endpoint
`app/api/seed/route.ts:159-173` (`DELETE`) wipes **all** of the admin's mood entries, not just seeded ones. Nothing in the UI references `/api/seed` (grep found only the route file), so this is a footgun with no caller. Remove it, or scope the delete to seeded rows. **-~15 lines.**

### 18. Two CSV helpers
`lib/csv.ts` (server, `csvCell`) and `components/history/csv.ts` (client, `countCsvEntries`) aren't duplicates in function, but they're two CSV files for one feature; the client-side counter exists only because of finding 15. Once the export sets `X-Entry-Count`, `countCsvEntries` can go. **-~28 lines.**

---

**Verdict:** Solid, security-conscious code — IDOR checks, advisory locks, serializable invite transactions, and last-admin guards are all present. Fix the three Must-fix items (wrong analytics streak, import duplicate days, and the dotted-path auth gap) before wider use; the rest is hardening and lean-up.

**Lean:** ~-90 lines, 0 dependencies possible.

## Not checked
- Visual/UX behaviour in a browser (covered by prior audit #28) and the shadcn/Radix component internals.
- `Dockerfile`, `next.config.ts` headers, and the actual Prisma migration SQL (only `schema.prisma` was read).
- Next.js 16 framework internals (route/matcher semantics taken from the docs in `node_modules` and the code as written).
- Load/performance under real data volumes — findings 8–10 are reasoned from the queries, not measured.
- Email delivery against a live Resend account, and SSO provider flows.
- A clean `npm run typecheck` — the current run fails on duplicated `.next/types/* 2.ts` build artifacts, so app-source type errors (if any) are masked; delete `.next/` and rerun.
