---
phase: 12-installable-pwa-with-safe-offline-logging
plan: 06
subsystem: client-offline-ui
tags: [offline-outbox, react-context, conflict-resolution, session-cleanup, pwa, accessibility, typescript]

# Dependency graph
requires:
  - phase: 12-03
    provides: "Per-user IndexedDB outbox, replayOutbox, planConflictResolution, useOutboxState, createMoodEntryOrQueue"
  - phase: 12-01
    provides: "Manifest, service worker and static cache naming (moodscaparr-static-*) the cleanup preserves"
provides:
  - "OfflineProvider: session-scoped purge of other users, mount/online/focus/visibility replay, manual retry, conflict queue"
  - "OutboxBanner: pending/auth/conflict announcements with Retry"
  - "ConflictDialog: replace / keep / discard execution with a prefill escape hatch and no field-level merge"
  - "useOfflineStatus: canEdit + disabledReason for offline/auth-required edit and delete controls"
  - "clearOfflineDataForUser: awaited outbox + non-static cache deletion on sign-out and account deletion"
affects: [12-05-e2e, offline-conflict-dialog, session-cleanup, quick-log, wizard]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Context provider owns replay triggers; every browser API is behind typeof window or an effect"
    - "No global outbox clear: deleteOutboxExceptUser on authenticated mount, deleteOutboxForUser on sign-out"
    - "Conflict prefill is a user-scoped sessionStorage draft consumed once and deleted from the outbox only after a successful save"
  key-files:
    created:
      - hooks/use-offline-status.ts
      - components/offline/offline-provider.tsx
      - components/offline/outbox-banner.tsx
      - components/offline/conflict-dialog.tsx
    modified:
      - components/app-layout-client.tsx
      - components/quick-log.tsx
      - components/wizard/wizard-page.tsx
      - app/(app)/wizard/wizard-edit.tsx
      - components/history/entry-card.tsx
      - components/history/entry-detail-dialog.tsx
      - components/entry-card.tsx
      - components/delete-dialog.tsx
      - lib/session-cleanup.ts
      - components/nav-user.tsx
      - components/settings/delete-account.tsx
      - tests/session-cleanup.test.ts

key-decisions:
  - "OfflineProvider returns early on an undefined userId (setOutboxUser(null) only), so the first unauthenticated render cannot wipe every retained queue."
  - "Login's clearLegacyUserData stays outbox-free by construction: clearUserScopedData only touches React Query + localStorage/sessionStorage, and the outbox key space is not in SCOPED_USER_DATA_PREFIXES."
  - "Replace without an existingId writes {id, payload} to offline-conflict-draft:<userId> and routes to /wizard; the outbox item is deleted only after the wizard save succeeds, so abandoning the wizard cannot silently drop the log."
  - "Keep re-creates with a fresh clientMutationId; Replace only issues a PUT when planConflictResolution returns an existingId."
  - "useOfflineStatus also returns disabledReason (authRequired-aware) so all edit/delete surfaces share one accessible explanation."

requirements-completed: [PWA-03, PWA-04, PWA-05]

# Metrics
duration: ~2h (incl. repeated tsc/build filesystem stalls)
completed: 2026-12-06
---

# Phase 12 Plan 06: Offline provider, conflict UI, and scoped logout cleanup Summary

**Session-scoped OfflineProvider wiring 12-03's outbox into the app: replay on mount/reconnect/foreground/manual retry, a queue banner, a replace/keep/discard conflict dialog with a wizard-prefill escape hatch, disabled offline edit/delete affordances, and awaited outbox + non-static cache cleanup on sign-out — while login still deletes nothing from the queue.**

## Performance

- **Duration:** ~2h wall, dominated by pathological filesystem cold reads (tsc: 4.36s CPU / 5m20s wall; tests: 4.5s CPU / 1m25s wall)
- **Started:** 2026-12-05
- **Completed:** 2026-12-06
- **Tasks:** 3/3
- **Files modified:** 16 (4 created, 12 modified)

## Accomplishments

- `hooks/use-offline-status.ts`: `useSyncExternalStore` over `online`/`offline` combined with `useOutboxState().authRequired`; returns `canEdit` and a reason string.
- `components/offline/offline-provider.tsx`: guards `if (!userId)` before every outbox call, purges only other users on authenticated mount (`deleteOutboxExceptUser`), sets the store user, replays, and re-replays on `online`, `focus`, and visible `visibilitychange`; exposes `{ pendingCount, authRequired, conflicts, retry }` with conflicts sorted by `createdAt`; mounts `ConflictDialog`.
- `components/offline/outbox-banner.tsx`: `role="status"` waiting/syncing with a Retry button, `role="alert"` for auth-required (sign-in link) and conflicts.
- `components/offline/conflict-dialog.tsx`: executes `planConflictResolution` — update → PUT then delete, keep → POST with a new UUID then delete, discard → delete, prefill → user-scoped sessionStorage draft + `/wizard`; invalidates the seven date-dependent query keys and refreshes the outbox snapshot.
- `components/app-layout-client.tsx`: `OfflineProvider` wraps the app shell, banner sits above `<main>`, so auth pages never mount replay logic.
- `components/quick-log.tsx` + `components/wizard/wizard-page.tsx`: `useCreateMoodEntry(userId)` via nullable `profile.data?.…` paths; `queued` results show "Saved offline — will sync", skip unlock toasts, refresh the outbox snapshot so the banner appears immediately, clear the draft, and navigate.
- `app/(app)/wizard/wizard-edit.tsx`: reads `session?.user?.id`, waits for the session before mounting the non-edit form, consumes `offline-conflict-draft:<userId>` once from a lazy initializer (validated with `fullSchema`), passes `initialData` + `onSaved`, and deletes the queued item after a successful save.
- Edit/delete disabled while offline or auth-required in history cards, the detail dialog, the dashboard card, and the delete confirmation, each carrying a reason.
- `lib/session-cleanup.ts`: `clearOfflineDataForUser(userId)` awaits `deleteOutboxForUser` and deletes every cache not prefixed `moodscaparr-static-`; `offline-conflict-draft:` registered; explicit comment that the login sweep never touches the outbox.
- `components/nav-user.tsx` and `components/settings/delete-account.tsx`: awaited offline cleanup before navigation (sign-out both on success and in the ambiguous-failure `finally`).
- `tests/session-cleanup.test.ts`: 3 new assertions covering conflict-draft scoping and the impossibility of matching an outbox item by storage key.

## Task Commits

No commits were made, per the execution instructions. All changes remain in the working tree.

## Files Created/Modified

- `hooks/use-offline-status.ts` — offline/auth edit gate + reason
- `components/offline/offline-provider.tsx` — session purge, replay triggers, context, conflict dialog mount
- `components/offline/outbox-banner.tsx` — queue status announcements
- `components/offline/conflict-dialog.tsx` — replace/keep/discard/prefill
- `components/app-layout-client.tsx` — provider + banner placement
- `components/quick-log.tsx` — userId + queued feedback
- `components/wizard/wizard-page.tsx` — userId prop, queued feedback, `onSaved`
- `app/(app)/wizard/wizard-edit.tsx` — user-scoped conflict draft consumption
- `components/history/entry-card.tsx`, `components/history/entry-detail-dialog.tsx`, `components/entry-card.tsx`, `components/delete-dialog.tsx` — disabled edit/delete with reason
- `lib/session-cleanup.ts` — `clearOfflineDataForUser`, prefix, outbox-exclusion comment
- `components/nav-user.tsx`, `components/settings/delete-account.tsx` — awaited cleanup
- `tests/session-cleanup.test.ts` — new scoping assertions

## Decisions Made

- The `if (!userId)` guard is the first statement in the mount effect; only an in-memory `setOutboxUser(null)` runs without a session, so an unauthenticated render cannot clear every user's queue.
- Queue cleanup lives in `clearOfflineDataForUser` rather than `clearUserScopedData`, keeping the synchronous login sweep outbox-free by design instead of by call-site discipline.
- Replace-without-id keeps the queued item until the wizard actually saves (draft carries the outbox id), trading a re-opened dialog on abandonment for never losing a log.
- `useOfflineStatus` returns a reason string so the four edit/delete surfaces cannot drift in wording.
- Sign-out clears offline data twice on success (once before `router.push`, once in `finally`); the operations are idempotent and the `finally` covers an ambiguous network failure.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Layout integrity] `OutboxBanner` renders from `AppLayoutClient`, not from inside `OfflineProvider`**
- **Found during:** Task 1
- **Issue:** `OfflineProvider` renders only a context provider (no DOM wrapper) inside the sidebar's flex row. Rendering the banner there would insert a third flex child beside the sidebar and the content column.
- **Fix:** `OfflineProvider` owns replay/context and mounts `ConflictDialog`; `AppLayoutClient` renders `<OutboxBanner />` directly above `<main>` inside the content column, still inside the provider.
- **Files modified:** `components/offline/offline-provider.tsx`, `components/app-layout-client.tsx`
- **Verification:** typecheck + grep gates pass; layout structure unchanged.

**2. [Rule 2 - Data-loss prevention] Conflict prefill keeps the queued item until the save succeeds**
- **Found during:** Task 2
- **Issue:** Deleting the outbox item at prefill time would silently drop the log if the user abandoned the wizard; keeping it without any cleanup would leave a permanent conflict.
- **Fix:** The draft stores `{ id, payload }`; `wizard-edit` consumes the key once, passes `onSaved`, and deletes the outbox item only after `createMoodEntry` succeeds. `planConflictResolution` is still the sole authority for PUT vs prefill.
- **Files modified:** `components/offline/conflict-dialog.tsx`, `app/(app)/wizard/wizard-edit.tsx`, `components/wizard/wizard-page.tsx`
- **Verification:** typecheck passes; no PUT path exists without `existingId`.

**3. [Rule 1 - Correctness] `useOfflineStatus` returns a reason, not just a boolean**
- **Found during:** Task 2
- **Issue:** Four components need the same accessible explanation; auth-required ("Sign in to edit or delete") differs from offline ("Editing and deleting need a connection").
- **Fix:** Hook returns `{ isOffline, canEdit, disabledReason }`.
- **Files modified:** `hooks/use-offline-status.ts` + four consumers
- **Verification:** typecheck passes; all grep gates pass.

**4. [Rule 2 - Missing critical feedback] Queued creates refresh the outbox snapshot**
- **Found during:** Post-task review of the offline → banner flow
- **Issue:** `enqueueOutbox` writes IndexedDB but the store snapshot only refreshed on mount/replay triggers, so the dashboard banner would not show the just-queued item until the next online/focus event.
- **Fix:** After a `queued` result, Quick Log and Wizard call `refreshOutbox()` (plan-owned files only; `lib/offline/*` internals untouched).
- **Files modified:** `components/quick-log.tsx`, `components/wizard/wizard-page.tsx`
- **Verification:** typecheck and build pass.

**5. [Rule 3 - Environment] npm/tsc wrappers wedged with 0 CPU**
- **Found during:** Task 2 verification
- **Issue:** Two `tsc --noEmit` runs sat at 0:00 CPU for 15–25 minutes (filesystem cold-read stall, same class as 12-03). A `kill` of the zsh wrapper left the node child orphaned and competing.
- **Fix:** Killed the orphaned child, warmed the filesystem with tiny node/ls calls, then ran `/opt/homebrew/bin/node ./node_modules/typescript/bin/tsc --noEmit` directly (5m20s wall, exit 0). Tests ran via `node ./node_modules/tsx/dist/cli.mjs --test tests/*.test.ts`.
- **Verification:** see commands table.

**6. [Rule 1 - Lint gate] Conflict prefill moved out of setState-in-effect**
- **Found during:** Phase gate after execution
- **Issue:** `react-hooks/set-state-in-effect` flagged `wizard-edit.tsx` for calling `setConflictItemId` / `setInitialData` synchronously inside the prefill `useEffect`.
- **Fix:** The non-edit flow now renders a skeleton until `authClient.useSession()` resolves, then mounts `WizardEditorInner`, whose lazy `useState` initializer reads the user-scoped draft (no removal during render). A mount effect keyed on the draft's storage key consumes it once, and the outbox item is still deleted only after a successful save. Edit-fetch behavior is unchanged.
- **Files modified:** `app/(app)/wizard/wizard-edit.tsx`
- **Verification:** ESLint exit 0; typecheck and unit tests pass.

---

**Total deviations:** 6 (2 structural/correctness, 1 feedback wiring, 1 interface, 1 environment, 1 lint gate)
**Impact on plan:** No scope change; all plan grep gates and acceptance criteria hold.

## Issues Encountered

- Filesystem cold reads make tool startups take minutes of wall time while burning seconds of CPU. Direct `node` invocations are the reliable form in this environment.

## Known Stubs

- `status: "syncing"` is still never written (inherited from 12-03), so the banner's "Syncing…" branch is dormant. Pending, auth, and conflict states are live; this does not block PWA-03/04/05.

## Threat Flags

None beyond the plan's threat model. Mitigations landed: T-12-14 (auth items retained, provider purges only others, login sweep outbox-free), T-12-16 (user-scoped draft consumed once and registered in `SCOPED_USER_DATA_PREFIXES`), T-12-31 (awaited cleanup in both call sites), T-12-32 (only `moodscaparr-static-*` caches survive), T-12-33 (edit/delete disabled with a reason; no code path queues updates or deletes).

## Next Phase Readiness

- 12-05 E2E can assert: offline create → queued banner; reconnect → one row; sign-out → outbox empty and non-static caches gone; re-login after 401 → retained item replays exactly once; conflict → replace keeps one row.
- `npm run build` and the full unit suite pass with the working tree as-is.

---

## Self-Check

- Created files exist: `hooks/use-offline-status.ts`, `components/offline/{offline-provider,outbox-banner,conflict-dialog}.tsx` — PASSED.
- No commit hashes to verify (no commits by instruction) — PASSED.

## EXECUTION COMPLETE

### Commands (exit codes)

| Command | Exit |
|---------|------|
| `node node_modules/eslint/bin/eslint.js "app/(app)/wizard/wizard-edit.tsx" components lib hooks tests e2e types` | 0 |
| `/opt/homebrew/bin/node ./node_modules/typescript/bin/tsc --noEmit` (Task 1) | 0 |
| `/opt/homebrew/bin/node ./node_modules/typescript/bin/tsc --noEmit` (final) | 0 (5m20s wall, 4.36s CPU) |
| `node ./node_modules/tsx/dist/cli.mjs --test tests/*.test.ts` | 0 (107/107 pass, 3 new) |
| `npm run build` (first, concurrent with final 2 edits) | 0 |
| `npm run build` (final, after all edits) | 0 (compiled successfully in 4.2s) |

### Verification results

- Task 1 gates: `if (!userId)`, `deleteOutboxExceptUser`, `OfflineProvider` in layout, `useCreateMoodEntry(userId` in wizard, `queued` in quick-log, `export function useOfflineStatus` — all PASS.
- Task 2 gates: `planConflictResolution` in dialog, `offline-conflict-draft:` in wizard-edit, `useOfflineStatus` in all three edit surfaces + delete dialog, `ConflictDialog` in provider — all PASS.
- Task 3 gates: `clearOfflineDataForUser` exported and awaited in both call sites, `offline-conflict-draft:` registered, **no `clearOutbox` string** in `lib/session-cleanup.ts` — all PASS.
- Login path: `app/auth/login/page.tsx:80,93` still calls `clearLegacyUserData()` → `clearUserScopedData()` with no outbox access; a retained `auth` item survives re-login and is replayed once by `replayOutbox`.
- Conflict plan: Replace without `existingId` always takes prefill (planner), Keep uses `crypto.randomUUID()`, Discard deletes only the queue item.
- Phase gate: `react-hooks/set-state-in-effect` fixed by moving the prefill read into a lazy initializer (session-gated); ESLint over the whole source tree exits 0, `tsc --noEmit` exits 0, and 107/107 unit tests pass with no behavior change (draft still consumed once, outbox item still deleted only after a successful save, edit fetch untouched).

### Build

`npm run build` passed twice (the final run compiled successfully in 4.2s, exit 0). The later `react-hooks/set-state-in-effect` fix is confined to the wizard-edit client component and was verified with ESLint, `tsc --noEmit`, and the full unit suite only.

### Uncommitted

All changes remain in the working tree (16 files: 4 new, 12 modified).

*Phase: 12-installable-pwa-with-safe-offline-logging*
*Completed: 2026-12-06*
