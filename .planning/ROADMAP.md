# Roadmap: Moodscaparr

## Overview

Phase 1–3 built the full MVP: auth, mood diary, dashboard, history, analytics, achievements, admin. Phase 4 containerized the entire app for single-command self-hosting. v1.2 modernizes the UI with a sidebar + bottom-tab navigation architecture, route groups, session infrastructure, and eliminates 7x duplicated layout boilerplate.

## Milestones

- ✅ **v1.0 MVP** — Phases 1-3 (shipped 2026-07-06)
- ✅ **v1.1 Docker Deployment** — Phase 4, 4.1 (shipped 2026-07-13)
- ✅ **v1.2 UI Redesign** — Phases 5-8 (shipped 2026-07-14)
- ✅ **v1.3 Glassmorphism Design System** — Phase 9 (shipped 2026-07-14)
- 🚧 **v2.0 Product-Grade Hardening** — Phase 10 (in progress)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-3) — SHIPPED 2026-07-06</summary>

- [x] Phase 1: Foundation & Core Diary (3/3 plans) — completed 2026-07-06
- [x] Phase 2: Dashboard, History & Insights (4/4 plans) — completed 2026-07-06
- [x] Phase 3: Gamification, Profile & Admin (2/2 plans) — completed 2026-07-06

</details>

<details>
<summary>✅ v1.1 Docker Deployment (Phases 4-4.1) — SHIPPED 2026-07-13</summary>

- [x] Phase 4: Docker Deployment (1/1 plans) — completed 2026-07-06
- [x] Phase 04.1: Address Documentation Gaps (1/1 plans) — completed 2026-07-13 (INSERTED)

</details>

<details>
<summary>✅ v1.2 UI Redesign (Phases 5-8) — SHIPPED 2026-07-14</summary>

- [x] **Phase 5: Foundation** — Route groups & nav config module (completed 2026-07-14)
- [x] **Phase 6: Layout Shell & Session** — Sidebar, bottom tabs, responsive layout, session provider (completed 2026-07-14)
- [x] **Phase 7: Page Migration** — All 8 pages migrated to `(app)/` route group (completed 2026-07-14)
- [x] **Phase 8: Cleanup** — Removed unused Header component (completed 2026-07-14)

</details>

### ✅ v1.3 Glassmorphism Design System — SHIPPED 2026-07-14

**Goal:** Apply frosted glass aesthetic across all UI surfaces — cards, sidebar, dropdowns, entry cards, and overlays.

- [x] Phase 9: Glassmorphism Design System — CSS tokens, card/surface styling, backdrop-blur, depth layering (completed 2026-07-14)

### 🚧 v2.0 Product-Grade Hardening (in progress)

- [ ] Phase 10: Product-grade brand, accessibility, and correctness hardening
- [ ] Phase 11: Multiple mood logs per day
- [ ] Phase 12: Installable PWA with safe offline logging

## Phase Details

### Phase 5: Foundation

**Goal**: Route groups and navigation config established with zero visual change
**Depends on**: Nothing within v1.2
**Requirements**: UI-03, UI-04
**Success Criteria** (what must be TRUE):

  1. Route groups `(app)` and `(auth)` exist with correct folder structure — all existing URLs unchanged
  2. `lib/navigation.ts` exports typed NavItem array with all nav items, icons, URLs, and adminOnly flags
  3. Both `(app)` and `(auth)` layouts render placeholder content without breaking existing page behavior
  4. Old auth pages remain accessible under original `/auth/*` URLs during transition

**Plans**: 1 plan

Plans:

- [x] 05-01-PLAN.md — Route group shells + navigation config module

### Phase 6: Layout Shell & Session

**Goal**: Users see new sidebar/bottom-tab navigation with persistent session — no more flash-of-login-form on navigation
**Depends on**: Phase 5
**Requirements**: UI-01, UI-02, UI-05, UI-06
**Success Criteria** (what must be TRUE):

  1. Desktop users (≥1024px) see a collapsible sidebar with icon+label links and active route highlighting
  2. Mobile users (<1024px) see a bottom tab bar with 5 tabs, safe-area-aware, no content overlap
  3. Session/auth state is provided at root layout — no page fetches its own session via useEffect
  4. SidebarProvider lives in root `app/layout.tsx` — collapse state persists across navigations
  5. Nav items in both sidebar and bottom tabs draw from the single `lib/navigation.ts` config

**Plans**: 2 plans
**UI hint**: yes

Plans:
**Wave 1**

- [x] 06-01-PLAN.md — Install shadcn sidebar + avatar component families

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 06-02-PLAN.md — Create layout shell components + wire root/app layouts

### Phase 7: Page Migration

**Goal**: All pages use new layout shell cleanly, Header boilerplate eliminated
**Depends on**: Phase 6
**Requirements**: UI-07
**Success Criteria** (what must be TRUE):

  1. All 7+ pages render correctly inside `(app)` layout with zero Header imports
  2. No page has its own useEffect session fetch — session comes from provider
  3. No page has `min-h-screen` or wrapper div that conflicts with layout shell
  4. Every page content area properly respects bottom tab padding (`pb-safe`)

**Plans**: 2 plans
**UI hint**: yes

Plans:
**Wave 1**

- [x] 07-01-PLAN.md — Bulk client-page migration (analytics, calendar, achievements, history, settings)
- [x] 07-02-PLAN.md — Special-case page migration (dashboard, admin, wizard)

### Phase 8: Cleanup

**Goal**: Old code removed, no regression
**Depends on**: Phase 7
**Requirements**: UI-08
**Success Criteria** (what must be TRUE):

  1. `components/header.tsx` deleted — zero `import.*Header from` matches across codebase
  2. All 8 migrated pages load without errors in both desktop and mobile viewports
  3. No console errors related to missing layout infrastructure or orphaned imports

**Plans**: 0 plans (inline cleanup)

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|---------------|--------|-----------|
| 1. Foundation & Core Diary | v1.0 | 3/3 | ✅ Complete | 2026-07-06 |
| 2. Dashboard, History & Insights | v1.0 | 4/4 | ✅ Complete | 2026-07-06 |
| 3. Gamification, Profile & Admin | v1.0 | 2/2 | ✅ Complete | 2026-07-06 |
| 4. Docker Deployment | v1.1 | 1/1 | ✅ Complete | 2026-07-06 |
| 04.1. Address Documentation Gaps | v1.1 | 1/1 | ✅ Complete | 2026-07-13 |
| 5. Foundation | v1.2 | 1/1 | Complete   | 2026-07-14 |
| 6. Layout Shell & Session | v1.2 | 2/2 | Complete   | 2026-07-14 |
| 7. Page Migration | v1.2 | 2/2 | Complete   | 2026-07-14 |
| 8. Cleanup | v1.2 | inline | ✅ Complete | 2026-07-14 |
| 9. Glassmorphism Design System | v1.3 | 1/1 | ✅ Complete | 2026-07-14 |
| 10. Product-grade brand, accessibility, and correctness hardening | v2.0 | 12/12 | ✅ Complete | 2026-12-05 |
| 11. Multiple mood logs per day | v2.0 | 5/5 | ✅ Complete | 2026-12-05 |
| 12. Installable PWA with safe offline logging | v2.0 | 6/6 | ✅ Complete | 2026-12-06 |

### Phase 10: Product-grade brand, accessibility, and correctness hardening

**Goal**: The interface looks and behaves like a deliberate warm-journal product, passes WCAG AA in light and dark, and the audit's correctness, security, performance, and dead-code gaps are closed.
**Depends on**: Nothing (builds on shipped v1.3)
**Requirements**: DS-01..DS-09, A11Y-01..A11Y-14, UX-01..UX-05, DATA-01..DATA-04, SEC-01..SEC-02, API-01..API-03, PERF-01..PERF-03, LEAN-01..LEAN-06
**Success Criteria** (what must be TRUE):

  1. Warm-journal palette and Lora/Raleway typography are implemented as tokens; no stock shadcn greys remain on product surfaces, and light/dark contrast passes AA.
  2. Charts, calendar heat-map, focus rings, input boundaries, and touch targets meet WCAG 2.2 AA; keyboard reaches every action and a skip link bypasses navigation.
  3. Analytics streak is independent of the selected range and uses the user's timezone; import cannot create a second entry for an existing local day.
  4. Auth middleware and the admin-settings GET guard leave no dotted-path or unauthenticated admin surface.
  5. Audit lean items are removed (duplicate health route, dead fetchers, duplicate seed constants, unreferenced destructive endpoint).
  6. Imports and analytics have regression tests; typecheck, full tests, lint, Prisma validate, Next build, and light/dark browser checks at 375–1440 pass.

**Plans**: 12 plans

Plans:
**Wave 1**
- [ ] 10-01-PLAN.md — Warm-journal tokens, chart ramps, and Lora/Raleway typography
- [ ] 10-02-PLAN.md — Whole-history, timezone-aware analytics streak with regression test
- [ ] 10-03-PLAN.md — Import duplicate-day guard, date validation, and partial unique index
- [ ] 10-04-PLAN.md — Soft-UI card, focus-ring, mobile-control, and toast primitive fixes
- [ ] 10-05-PLAN.md — Static-only proxy matcher, admin settings guard, and JSON/pagination validation
- [ ] 10-06-PLAN.md — Aggregate achievement inputs, admin stats, and lean rate limiter

**Wave 2** *(blocked on Wave 1 completion)*
- [ ] 10-07-PLAN.md — Page shell, skip link, dashboard/history brand and error fixes
- [ ] 10-11-PLAN.md — Global error and boundary copy plus Button recovery

**Wave 3** *(blocked on Wave 2 completion)*
- [ ] 10-08-PLAN.md — Analytics/calendar tokens, calendar contrast, and single month nav
- [ ] 10-09-PLAN.md — Settings/wizard accessibility, action hierarchy, and motion guards
- [ ] 10-10-PLAN.md — Admin/achievements tokenisation and auth screen headings/focus

**Wave 4** *(blocked on Wave 3 completion)*
- [ ] 10-12-PLAN.md — Remove dead routes, fetchers, seed duplication, and mood-selector

**Cross-cutting constraints:** <!-- gsd:generated -->
- Commits reference issue #29; the phase human-verify gate supplies the confirm-before-commit step

### Phase 11: Multiple mood logs per day

**Goal**: Users can log several moods per day without conflict, while day-level views and streaks remain intelligible.
**Requirements**: ML-01..ML-09
**Depends on**: Phase 10
**Success Criteria** (what must be TRUE):

  1. A second and third log on the same local day are saved with distinct timestamps; no 409 or duplicate-day block.
  2. Calendar shows one cell per day with a count and day aggregate; dashboard shows today's latest/aggregate plus count.
  3. Streak counts distinct logged days; analytics entry totals still count individual logs.
  4. Import accepts multiple same-day entries; only ID conflicts remain.
  5. The partial unique index is dropped safely on deploy and the old conflict UI/copy is removed.

**Plans**: 5 plans

Plans:
- [ ] 11-01-PLAN.md — Deploy drops the legacy unique index and adds the non-unique day index
- [ ] 11-02-PLAN.md — Create always inserts; import conflicts only on id ownership/content
- [ ] 11-03-PLAN.md — Calendar aggregates a day and lists all logs in a day dialog
- [ ] 11-04-PLAN.md — Quick Log/wizard drop conflict UI; dashboard shows latest plus count
- [ ] 11-05-PLAN.md — Analytics multi-log tests, doc copy, full verification

### Phase 12: Installable PWA with safe offline logging

**Goal**: Make Moodscaparr installable and usable offline without reintroducing cross-account data leaks or non-idempotent sync.
**Requirements**: PWA-01..PWA-07
**Depends on**: Phase 11
**Success Criteria** (what must be TRUE):

  1. Manifest/icons/install prompt work on Chrome/Edge/Android; iOS Add to Home Screen guide shown.
  2. Service worker caches static assets and an offline page only; authenticated HTML/API is never cached.
  3. Offline log outbox is per-user, cleared on logout, and replay is idempotent via a client mutation id.
  4. Conflicts offer replace/keep/discard; no field-level merge is implied.
  5. Reminder delivery has a scheduler that actually runs; email-first, web push optional with lifecycle cleanup.
  6. Offline isolation and replay are covered by automated Playwright tests.

**Plans**: 6 plans

Plans:
- [ ] 12-01-PLAN.md — Tracer: manifest, icons, static-only SW, offline page, install UI, proxy/Docker plumbing
- [ ] 12-02-PLAN.md — Schema + idempotent POST (clientMutationId), reminder persistence foundation
- [ ] 12-03-PLAN.md — Offline data engine: IndexedDB outbox, replay classification, conflict planner
- [ ] 12-04-PLAN.md — Reminder scheduler in-process, timezone/DST-aware email, opt-in settings
- [ ] 12-05-PLAN.md — Playwright offline/isolation/expired-session/install specs, docs, full verification
- [ ] 12-06-PLAN.md — Offline UI: provider/banner, conflict dialog, create feedback, scoped awaited cleanup, offline edit/delete disable
