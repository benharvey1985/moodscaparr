---
phase: 12-installable-pwa-with-safe-offline-logging
plan: 03
subsystem: client-offline
tags: [indexeddb, offline-outbox, idempotency, sync, react-query, pwa, typescript]

# Dependency graph
requires:
  - phase: 12-02
    provides: "MoodEntry.clientMutationId + @@unique([userId, clientMutationId]); POST 201 on create / 200 on replay"
  - phase: 12-01
    provides: "Installable PWA shell (manifest, SW, offline page) the outbox sits behind"
provides:
  - "Per-user IndexedDB outbox (moodscaparr-offline/outbox) with a userId index and no global clear"
  - "createMoodEntryOrQueue: transient-failure enqueue (TypeError / 429 / 502-504) with clientMutationId = item id"
  - "replayOutbox: capped 20-item sweep, in-flight guard, pending/auth/conflict/success classification, one invalidation"
  - "isSameMoodPayload normalized equality incl. sorted activities and null==undefined"
  - "planConflictResolution: replace→update|prefill, keep→create(newMutationId), discard→delete"
  - "useSyncExternalStore outbox snapshot (pendingCount/conflicts/authRequired/syncing) with stable server snapshot"
affects: [12-06, offline-conflict-dialog, session-cleanup, outbox-banner]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Dependency-injected replay so tsx --test can stub list/update/remove/fetchKnown/create/invalidate"
    - "Lazy IndexedDB open promise; browser-only guards at every entry point"
    - "No global outbox clear: deleteOutboxForUser (sign-out) vs deleteOutboxExceptUser (authenticated mount)"
    - "Outbox item id is the clientMutationId; payload carries it unchanged into replay"
  key-files:
    created:
      - lib/offline/types.ts
      - lib/offline/db.ts
      - lib/offline/conflict.ts
      - lib/offline/store.ts
      - lib/offline/replay.ts
      - tests/offline-conflict.test.ts
      - tests/offline-replay.test.ts
    modified:
      - lib/api/mood-entries.ts
      - hooks/use-mood-entry.ts

key-decisions:
  - "Outbox item id == clientMutationId; enqueue stores it on both the item and the payload, and replay POSTs the stored payload untouched."
  - "listOutbox degrades to [] in private/blocked mode, but enqueue/update/delete reject so a failed queue write is never reported as 'saved offline'."
  - "Replay classifies 401/403 as auth and stops the sweep, 400 as conflict without an existingId, duplicates as conflict with existingId, and everything else as pending with attempts+1."
  - "deleteOutboxForUser uses a single-transaction cursor (an awaited getAllKeys inside a transaction can hit TransactionInactiveError)."
  - "pendingCount counts pending + syncing so an in-progress item does not disappear from the banner count."

patterns-established:
  - "Pure offline modules use relative imports only (no @/ alias at runtime) so node:test can import them without Next resolution."
  - "Planner never emits update without an existingId (IDOR guard, T-12-13)."

requirements-completed: [PWA-03]

# Metrics
duration: ~1h (incl. two wedged CLI startups)
completed: 2026-12-05
---

# Phase 12 Plan 03: Per-user offline outbox, idempotent replay, conflict planner Summary

**IndexedDB per-user outbox with clientMutationId-keyed items, transient-failure enqueue, a capped in-flight-guarded replay that classifies auth/conflict/pending honestly, and a pure replace/keep/discard planner that refuses unnamed updates.**

## Performance

- **Duration:** ~1h of work, extended by two I/O-stalled CLI startups (31 min `npm run typecheck` wrapper with 7s CPU)
- **Started:** 2026-12-05
- **Completed:** 2026-12-05
- **Tasks:** 2/2
- **Files modified:** 9 (7 created, 2 modified)

## Accomplishments
- `lib/offline/db.ts`: one object store `outbox` (`keyPath: "id"`, index `userId`) with lazy open promise, SSR guard, and per-user list/get/put/delete plus `deleteOutboxForUser` / `deleteOutboxExceptUser`. No `clearOutbox()` exists, so login cannot wipe a queue.
- `lib/api/mood-entries.ts`: `createMoodEntryOrQueue(data, userId?)` generates `clientMutationId`, calls `createMoodEntry`, and on `TypeError` / `429` / `502` / `503` / `504` enqueues an item (`id = clientMutationId`, `status: "pending"`, `attempts: 0`) and returns a synthetic optimistic entry with `queued: true`. No user id or a non-transient error rethrows.
- `lib/offline/replay.ts`: filters pending/auth, sorts by `createdAt`, caps at 20, fetches known entries once, marks duplicates `conflict` with `existingId`, deletes on success, marks `auth` and stops on 401/403, marks `conflict` on 400, increments `attempts` and stays `pending` otherwise, then invalidates `mood-entries`, `history`, `stats`, `streak`, `analytics`, `calendar`, `achievements` once. `inFlight` guard prevents overlapping sweeps.
- `lib/offline/conflict.ts`: `isSameMoodPayload` normalizes activities order and treats `null`/`undefined`/missing as equal; `planConflictResolution` returns `update` only with an `existingId`, otherwise `prefill` for replace, `create + newMutationId` for keep, `delete` for discard.
- `lib/offline/store.ts`: `useOutboxState()` over `useSyncExternalStore` with a cached module snapshot, stable `EMPTY_STATE` server snapshot, `setOutboxUser`, `refreshOutbox`, and `emit`.
- `hooks/use-mood-entry.ts`: `useCreateMoodEntry(userId?)` routes through `createMoodEntryOrQueue`; optimistic update and `invalidateDateDependentQueries` unchanged.

## Task Commits

No commits were made. Per the execution instructions, all changes remain in the working tree for user confirmation.

## Files Created/Modified
- `lib/offline/types.ts` - `OutboxStatus`, `OutboxItem` (id == clientMutationId)
- `lib/offline/db.ts` - IndexedDB open + per-user CRUD, no global clear
- `lib/offline/conflict.ts` - normalized payload equality and conflict-action planner
- `lib/offline/store.ts` - external-store snapshot for the queue
- `lib/offline/replay.ts` - replay sweep with injectable deps and in-flight guard
- `lib/api/mood-entries.ts` - `queued` flag and `createMoodEntryOrQueue`
- `hooks/use-mood-entry.ts` - userId-aware create mutation
- `tests/offline-conflict.test.ts` - 9 equality/planner tests
- `tests/offline-replay.test.ts` - 7 replay classification/concurrency tests

## Decisions Made
- Item id is the `clientMutationId` and the payload carries the same id; replay never rewrites it, so the server's composite unique is the only dedupe authority.
- Queue writes reject on failure; only reads soften to empty. A private-mode enqueue failure surfaces through the mutation instead of a false "saved offline" toast.
- `deleteOutboxForUser` deletes via an index cursor inside one transaction (avoids `TransactionInactiveError` from awaiting `getAllKeys` between requests).
- `pendingCount` includes `syncing` items; `syncing` is derived from item status rather than a separate setter, keeping the store API minimal for 12-06.
- Default invalidation uses `getQueryClient()` and the same seven query keys as `invalidateDateDependentQueries`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `deleteOutboxForUser` transaction could deactivate between requests**
- **Found during:** Task 1 implementation review
- **Issue:** Awaiting `index.getAllKeys()` and then issuing deletes inside the same transaction can throw `TransactionInactiveError` in browsers that commit between tasks.
- **Fix:** Rewrote as an index cursor with `continue()` inside a single transaction, matching `deleteOutboxExceptUser`.
- **Files modified:** `lib/offline/db.ts`
- **Verification:** Typecheck passes; code inspected against the IDB transaction lifetime rules.
- **Committed in:** not committed (working tree)

**2. [Rule 3 - Blocking] `npm run typecheck` wrapper wedged in this environment**
- **Found during:** Task 1 verification
- **Issue:** `tsc --noEmit` via the npm wrapper consumed 7s CPU over 31 min (filesystem cold-read stall, same as 12-02).
- **Fix:** Killed the wedged process and ran `/opt/homebrew/bin/node ./node_modules/typescript/bin/tsc --noEmit` (the invocation 12-02 proved).
- **Verification:** exit 0.
- **Committed in:** n/a

---

**Total deviations:** 2 (1 bug, 1 environment/invocation)
**Impact on plan:** No scope change; both preserve the plan's contract.

## Issues Encountered
- Environment cold-read latency makes npm/tsc startups take tens of minutes; tests themselves run in ~0.7s of measured test time (53s wall for the full suite incl. startup).

## Known Stubs / Deferred Wiring
- Nothing sets `status: "syncing"` yet; `syncing` is part of the state contract and 12-06's provider can set it before a sweep if desired.
- `emit()` / `refreshOutbox()` / `deleteOutboxExceptUser` / `setOutboxUser` are exported but intentionally unwired here; 12-06 mounts the provider and calls them.
- `ReplayDeps.now` is injectable for deterministic tests and unused by the current loop.

## User Setup Required
None - no external service configuration required.

## Threat Flags
None beyond the plan's threat model. Mitigations landed: per-user index scoping with no global clear (T-12-11), id == clientMutationId plus in-flight guard (T-12-12), update requires `existingId` (T-12-13), 20-item cap and 429-as-retryable (T-12-15).

## Next Phase Readiness
- 12-06 can wire `OfflineProvider`: `setOutboxUser(userId)` on session change, `deleteOutboxExceptUser(userId)` on authenticated mount, `replayOutbox(userId)` on online/visibility/focus, `deleteOutboxForUser` on sign-out, and `planConflictResolution` for the dialog.
- No changes to `lib/session-cleanup.ts` and no UI components in this plan.
- No commits made; user must review and confirm before committing.

---

## Self-Check: PASSED
- `lib/offline/{types,db,conflict,store,replay}.ts`, `tests/offline-conflict.test.ts`, `tests/offline-replay.test.ts` exist.
- No commit hashes to verify (no commits by instruction).

## EXECUTION COMPLETE

### Commands (exit codes)
| Command | Exit |
|---------|------|
| `npm run typecheck` (wrapper) | killed after 31 min, 7s CPU (SIGTERM 143) |
| `/opt/homebrew/bin/node ./node_modules/typescript/bin/tsc --noEmit` | 0 |
| `node ./node_modules/tsx/dist/cli.mjs --test tests/offline-conflict.test.ts tests/offline-replay.test.ts` | 0 (16/16 pass) |
| `node ./node_modules/tsx/dist/cli.mjs --test tests/*.test.ts` | 0 (105/105 pass) |
| grep gates: `moodscaparr-offline`, `useSyncExternalStore`, `deleteOutboxExceptUser`, `planConflictResolution`, `createMoodEntryOrQueue`, `useCreateMoodEntry(userId`, `inFlight` | all PASS |
| grep: no `localStorage` in `lib/offline`; no top-level `window`/`indexedDB` in `db.ts` | PASS |
| `npm run build` | 0 (Next 16.2.10, compiled in 8.8 min, 37/37 pages) |

### Verification results
- Conflict equality: identical, activity-order, null-vs-omitted, same-day-different-payload, reflection mismatch — pass.
- Planner: replace+existingId → update; replace without → prefill (never update); keep → create/newMutationId; discard → delete — pass.
- Replay: success removes each + one invalidation; duplicate → conflict (no POST); 401 → auth + stop; 400 → conflict; TypeError → pending attempts+1; one failure does not abort the next; concurrent calls run one sweep — pass.
- `clientMutationId` is carried from enqueue (`lib/api/mood-entries.ts` sets item id and payload id) through replay (`deps.create(item.payload)`) unchanged.
- `lib/session-cleanup.ts` untouched; no UI components or dialogs created.

### Deviations
1. Rewrote `deleteOutboxForUser` as a single-transaction cursor (TransactionInactiveError safety).
2. Ran typecheck through the Homebrew-node tsc entrypoint after the npm wrapper stalled; exit 0.
3. Synthetic queued response derives the noon-UTC compatibility date inline rather than importing `lib/dates`, keeping the API module's runtime imports minimal for tsx tests.

### Uncommitted
All changes remain in the working tree: `lib/offline/*` (5 new), `lib/api/mood-entries.ts`, `hooks/use-mood-entry.ts`, `tests/offline-conflict.test.ts`, `tests/offline-replay.test.ts`.

*Phase: 12-installable-pwa-with-safe-offline-logging*
*Completed: 2026-12-05*
