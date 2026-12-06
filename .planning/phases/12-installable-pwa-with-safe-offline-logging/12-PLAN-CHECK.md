# Phase 12 Plan Check — Third Pass (revision confirmation)

**Verdict: PASS**
**Checked:** 2026-12-05
**Plans:** 12-01 (wave 1), 12-02 (wave 2), 12-03 + 12-04 (wave 3), 12-06 (wave 4), 12-05 (wave 5)
**Scope of this pass:** confirm the 12-04 pure/server split, the listed warning fixes, and that no new contradiction was introduced. The full plan set was not re-derived.

---

## 1. 12-04 split is real and the unit tests can run under `tsx --test`

| Module | Planned imports | Tested by | Runtime requirement |
|---|---|---|---|
| `lib/reminders/schedule.ts` | `lib/dates` (pure) | `tests/reminder-schedule.test.ts` | None |
| `lib/reminders/sweep.ts` | `lib/dates`, `lib/prisma-errors` (both pure); structural `db`/`send` deps; **no** `server-only`, `@/lib/prisma`, `@/lib/email` | `tests/reminder-sweep.test.ts` | None |
| `lib/reminders/scheduler.ts` | No `server-only`; no prisma/email; all deps injected (`env`, `globalState`, timers, `sweep`, `logger`) | `tests/reminder-scheduler.test.ts` | None |
| `lib/reminders/server.ts` | `server-only`, `prisma`, `sendReminderEmail`, `runReminderSweep`, `startReminderScheduler` | Not imported by tests | Server only |
| `instrumentation.ts` | Dynamic import of `./lib/reminders/server` only when `NEXT_RUNTIME === "nodejs"` | Not imported by tests | Server only |

**Evidence in the plan:**
- `12-04-PLAN.md` `files_modified` includes `lib/reminders/server.ts` (line 11).
- `artifacts` includes `lib/reminders/server.ts` — "server-only wiring of prisma + email + real clock" (lines 55-57).
- `key_links`: `instrumentation.ts` → `lib/reminders/server.ts` → `lib/reminders/scheduler.ts` (lines 63-71).
- Task 1 action: "Create `lib/reminders/sweep.ts` as a PURE module: NO `import "server-only"`, NO `@/lib/prisma`, NO `@/lib/email`, and no default dependencies. Export `runReminderSweep({ db, send, now })` with all three required — this is what unit tests call." Tests import `../lib/reminders/sweep`.
- Task 2 action: "Create `lib/reminders/scheduler.ts` as a PURE module with NO `server-only`, NO `@/lib/prisma`, and NO `@/lib/email` … all deps required." `lib/reminders/server.ts` is "the ONLY place that imports `prisma` and `sendReminderEmail`." The test imports `../lib/reminders/scheduler`; the wrapper "is never imported by tests."
- `instrumentation.ts` dynamic-imports `./lib/reminders/server` (not the pure scheduler) and calls `startReminderSchedulerOnServer()`.
- Task 1 verify runs `npx tsx --test tests/reminder-schedule.test.ts tests/reminder-sweep.test.ts`; Task 2 verify runs `npx tsx --test tests/reminder-scheduler.test.ts`; both also `npm run typecheck`.
- The pure sweep's transitive imports (`lib/dates.ts`, `lib/prisma-errors.ts`) contain no `server-only` and no Prisma client instantiation. `lib/dates.ts` is pure (verified in repo); `lib/prisma-errors.ts` is created by 12-02 as a structural P2002 check.
- `lib/prisma.ts`'s module-load `DATABASE_URL` throw and `lib/email.ts`'s `server-only` import are now only reached by `lib/reminders/server.ts`, which the tests do not import.

**Conclusion:** the unit tests can run under `tsx --test` with no database, no `.env`, and no Next bundler alias. The previous blocker is resolved.

---

## 2. Listed warning fixes

| Warning | Owner | Status | Evidence |
|---|---|---|---|
| W-A — guard undefined `userId` before `deleteOutboxExceptUser` | 12-06 T1 | **Present** | Action: "guard `if (!userId) return` before any outbox operation"; verify greps `if (!userId)`; acceptance: "Provider does nothing when `userId` is undefined." |
| W-B — reconnect before B's sign-in/reload | 12-05 T2 | **Present** | Cross-user spec: "while still offline, `context.clearCookies()` … call `context.setOffline(false)`, create/sign-in B … reload `/dashboard` as B." |
| W-C — sign-in-only helper for existing A | 12-05 T1/T2 | **Present** | `signIn(context, user)` posts only `/api/auth/sign-in/email`; `signUpAndSignIn` composes sign-up then `signIn`; expired step 4 explicitly uses `signIn(context, A)` and says NOT `signUpAndSignIn`. |
| W-D — manifest removed from SW cache list | 12-01 T2 | **Present** | T-12-02 now says cache-first only for `/_next/static/*` and `/icons/*`, "the manifest is network-only"; task action and must-have match. |
| W-G — conflict item selector | 12-06 T1/T2 | **Present** | Provider context `conflicts` is "the current user's items with status `conflict` sorted by `createdAt`"; dialog selects `conflicts[0]` and renders nothing when empty/`userId` undefined; `wizard-edit` guards undefined `userId`. |
| W-H — nullable profile access | 12-04 T3 | **Present** | Action uses `data.profile?.remindersEnabled ?? false` / `data.profile?.reminderHour ?? 19`; loading/error states retained. |
| W-E — 12-06 scope | 12-06 | Advisory, unchanged | Still 16 files / 3 tasks. The split from 12-03 reduced risk; no execution-blocking change required. |
| W-F — threat-ID continuity | all | Info, unchanged | All IDs unique; `T-12-30` remains unused (01-29, 31-33, SC-01). No duplicates. |

---

## 3. No new contradiction

### Module paths / wiring
- `lib/reminders/server.ts` is consistently present in `files_modified`, `artifacts`, `key_links`, Task 2 files/action/verify, and the `instrumentation.ts` import. No plan still tells `instrumentation.ts` to import the pure scheduler.
- `lib/reminders/sweep.ts` and `scheduler.ts` are described as pure in the objective, artifacts, task actions, verify gates, and acceptance criteria. The only `server-only`/prisma/email references are the wrapper.
- `runReminderSweep` signature is consistently `{ db, send, now }` with all three required in the action, the verify grep (`db: ReminderSweepDb`, `send: SendReminder`, `now: Date`), and the server wrapper call (`now: new Date()`).
- `startReminderScheduler` is consistently the pure factory; `startReminderSchedulerOnServer` is the wrapper entrypoint used by instrumentation.

### Wave order / write scopes
- 12-01 wave 1; 12-02 wave 2; 12-03 + 12-04 wave 3; 12-06 wave 4; 12-05 wave 5. Dependencies are acyclic and waves remain `max(dep) + 1`.
- 12-04 adding `lib/reminders/server.ts` stays inside its wave-3 write scope; it does not touch 12-03's files.
- 12-03/12-04 remain disjoint: 12-03 owns `lib/offline/*`, `lib/api/mood-entries.ts`, `hooks/use-mood-entry.ts`, offline tests; 12-04 owns `lib/reminders/*`, `instrumentation.ts`, `lib/email.ts`, profile API/settings, `Dockerfile`, reminder tests.
- 12-06 is sequential after 12-03; 12-05 remains the final verification wave. No new shared-file race.

### Threat IDs
- Unique across all six plans: T-12-01…29, T-12-31…33, T-12-SC-01. No duplicate `T-12-NN`.
- `T-12-30` is unused; this is a numbering gap, not a duplicate or contradiction.
- The new split does not change any threat ID or mitigation; T-12-17…23 still map to the claim, banned users, timezone validation, email escaping, log hygiene, retry storm, and Edge/multiple-start guard.

### PWA-01..07 coverage
| Requirement | Plans / tasks | Status |
|---|---|---|
| PWA-01 | 12-01 T1/T3; 12-05 T1 (`install-prompt.spec.ts`) | Covered |
| PWA-02 | 12-01 T2; 12-05 T1/T2 (cache purity) | Covered |
| PWA-03 | 12-02 T1/T2; 12-03 T1/T2; 12-06 T1/T3; 12-05 T2 | Covered |
| PWA-04 | 12-03 T1 (planner); 12-06 T2 (dialog) | Covered |
| PWA-05 | 12-06 T1/T3; 12-05 T2 | Covered |
| PWA-06 | 12-02 T1; 12-04 T1–T3 | Covered |
| PWA-07 | 12-05 T1/T2 | Covered |

All plans still have `files`, `action`, `verify`, `done`, `autonomous: true`, and the aggregate `requirements` fields cover PWA-01..07. No file path was removed or contradicted by the split.

---

## 4. Non-blocking residuals (recommended, not gating)

1. **`ensureOpenRegistration()` is defined but not explicitly invoked by any spec.** `e2e/helpers.ts` exports it, and `signUpAndSignIn` composes sign-up + sign-in but does not state that it calls `ensureOpenRegistration()`. In a reused DB with `invite_only=true`, new-user sign-up would fail. Add a call in `signUpAndSignIn` or at the start of each new-user spec. (Fresh disposable DBs are unaffected.)
2. **Cross-user spec race:** after `clearCookies` + `setOffline(false)`, A's `online` handler may still have an in-flight replay when B's sign-in cookie lands. If the A replay's POST is sent after B's cookie is set, the server would write A's payload under B. The test's DB assertion would catch it (so it should not silently pass), but the run can be flaky. Recommended: wait for A's "Session expired" banner / `auth` status before signing in B, and/or have `replayOutbox` verify the current session user matches `userId` before each POST (defense in depth).
3. **12-04 verification step 4** says to call `runReminderSweep` with the real `prisma`/`sendReminderEmail` deps; the now-required `now: new Date()` should be included in that manual smoke command.
4. **12-06 remains 16 files / 3 tasks** (W-E). Coherent, but if execution stalls, split Task 3 (cleanup) or Task 2's disable-edits work.
5. **12-05 Task 1 wording:** `playwright.config.ts` runs in the main Playwright process, not a worker; loading env in both config and helpers is still correct.
6. **T-12-30 gap** is cosmetic; renumber 31-33 to 30-32 only if strict continuity is required.

---

## 5. Final result

The 12-04 pure/server split is real, the unit tests no longer touch `server-only`, Prisma, email, `.env`, or Next aliases, and the listed warning fixes are present in their owning plans. No new module-path, wave-order, threat-ID, or requirement-coverage contradiction was introduced.

**PASS** — proceed to execution. The residuals above are non-gating; item 2 is the one worth adding before the E2E run to keep the isolation test deterministic.

## VERIFICATION COMPLETE
