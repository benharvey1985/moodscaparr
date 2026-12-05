# Phase 11 — Research

**Researched:** 2026-12-05 (auto)
**Question:** What changes are required to support multiple logs per local day without breaking calendar, dashboard, analytics, import, streaks, or deployment?

## Current state

- `POST /api/mood-entries` opens a transaction, takes `pg_advisory_xact_lock` per user, and returns `409` + `existingId` when `localDate` already exists.
- A partial unique index `MoodEntry_userId_localDate_key` is applied by `entrypoint.sh` after `prisma db push`; `prisma/sql/moodentry-localdate-unique.sql` is executed on every start.
- Calendar groups entries by `localDate` but keeps only the **first** (`indexEntriesByLocalDate` skips duplicates), so extra logs disappear.
- Heat-map and day dialog accept a single `MoodEntry`.
- Dashboard picks `entries.find(localDate === today)` — arbitrary first match.
- `computeStreak` already de-duplicates days via `Set`, so streaks are already correct with multiple logs.
- Analytics totals/frequency count rows; that is the desired per-log behaviour.
- Import `decideImportAction` rejects any row whose day already has an entry; import route performs an `existingSameDay` lookup.
- Backfill script reports whether the partial unique index exists.

## Implementation approach

### Data / API
1. `app/api/mood-entries/route.ts`: replace the transaction/guard with a direct `create` (plus `moodEntryWriteData`). Keep validation, auth, and post-write achievement check. Return 201 for every log.
2. Remove conflict fields from the quick-log path; `MoodApiError.existingId` may stay for PUT duplicate handling elsewhere, but it is no longer consumed by Quick Log.
3. `lib/api/import-plan.ts`: decision matrix becomes:
   - id exists, same user + same content → `skip`
   - id exists, other user or changed content → `conflict`
   - otherwise → `create` (same-day rows allowed)
4. Import route: drop `existingSameDay` lookup and pass `existingSameDay: null` conceptually; simplify signature. Keep advisory lock for chunk atomicity.
5. Schema: no change needed (no unique constraint in Prisma). Keep `@@index([userId, localDate])`? It was removed in phase 10; add a non-unique index for day grouping if missing. Recommended: add `@@index([userId, localDate])`.
6. Deployment: replace the index-apply step with a one-time/idempotent `DROP INDEX IF EXISTS "MoodEntry_userId_localDate_key"` SQL, executed after `db push`. Rename the SQL file to `moodentry-localdate-index-remove.sql`; delete the old apply file. Update docs and backfill report.
7. Existing duplicates are now valid; no data rewrite.

### Calendar
- Replace `indexEntriesByLocalDate` with `groupEntriesByLocalDate` returning `Map<string, MoodEntry[]>`.
- Add `aggregateCalendarDay(entries)` → `{ count, averageIntensity, dominantCategory, representativeEntry }`; tie-break dominant category by latest `createdAt`.
- Heat-map props: `entries: MoodEntry[]`, `onDayClick(entries, date)`. Cell color from aggregate; count pill when `> 1`; aria-label includes count and average.
- Calendar page: `selectedDay: { date, entries } | null`; render a new `DayEntriesDialog` listing logs (newest first) with `Open` per row; keep `EntryDetailDialog` for the selected single entry and the empty-day log dialog.

Visual contract: `11-UI-SPEC.md`.

### Dashboard / Quick Log
- Dashboard: `todayEntries = entries.filter(localDate === today)`; `latest = max createdAt`; status shows latest mood plus `N logs today` when `N > 1`.
- Quick Log: remove `existingId`/conflict block and `Edit existing entry`; generic failure toast stays.

### Analytics / streak
- No change required for streak (`Set` of days).
- `buildAnalyticsStats.totalEntries` remains row count. Verify "best/worst day" with same-day duplicates uses each log (acceptable).
- Optionally add `daysLogged` to stats, but not required by ML-06; skip for scope.

### Tests
- Update `tests/import-duplicate.test.ts`: same-day row now `create`; add explicit case.
- Add `tests/calendar-aggregate.test.ts` for grouping/average/dominant/count/tie-break.
- Add `tests/analytics-multilog.test.ts`: two same-day logs → `totalEntries 2`, streak 1 day.
- Keep existing date/streak tests.

## Ordering

1. API + import + SQL/deploy (writes can succeed).
2. Calendar grouping/UI + dashboard/quick-log.
3. Tests and docs.
UI depends on data shape but no schema dependency beyond index.

## Risks

- **Index drop fails** if the object name differs (quoted case). Use `DROP INDEX IF EXISTS "MoodEntry_userId_localDate_key"` and verify on a disposable DB.
- **Cell aggregate** must not hide logs: day click must receive all entries; count must be exposed in aria-label.
- **Tie-break** dominant category; define latest `createdAt`, then highest intensity.
- **Import idempotency**: same-day creates are now expected; do not conflate with ID conflicts.
- **Analytics semantics**: totals count logs; streak days distinct. Make this explicit in summaries/tests to avoid regressions.
- **Existing DB duplicates**: allowed; no backfill needed.
- **Entry detail flow**: keep single-entry dialog for History; day dialog lists entries and delegates.
- **Performance**: calendar already fetches a month; grouping is O(n).

## Validation

- Pure tests above; full `npm test`, typecheck, lint, Prisma validate, build.
- Disposable Postgres: apply schema, ensure index absent after SQL, insert two rows same `(userId, localDate)` successfully.
- API/HTTP: two POSTs same day → 201/201; import same-day file → imported count increases.
- Browser: log twice, dashboard says `2 logs today`, calendar cell shows count, day dialog lists both; analytics total increments; streak stays 1 day; History shows both.
