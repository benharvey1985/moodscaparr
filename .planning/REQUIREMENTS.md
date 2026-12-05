# Requirements: Moodscaparr

**Defined:** 2026-07-13
**Core Value:** Make mood tracking effortless enough to do daily, rewarding enough to sustain as a habit, and insightful enough to reveal personal emotional patterns.

## v2.0 Requirements

Requirements for milestone v2.0 (Product-Grade Hardening), derived from the 2026-12-05 UI/UX audit (`.planning/research/audit-uiux.md`) and ponytail audit (`.planning/research/audit-ponytail.md`). Brand direction: **warm journal** (confirmed).

### Design System

- [ ] **DS-01**: Implement the warm-journal palette as light/dark tokens (`#92400E`, `#A16207`, `#6366F1`, `#FFFBEB` equivalents), replace stock shadcn greys, and remove the cool body gradient
- [ ] **DS-02**: Load Lora for headings and Raleway for body via `next/font`, wire `--font-heading`, and remove the Geist alias
- [ ] **DS-03**: Define separate light/dark chart ramps from brand hues; every series holds ≥3:1 against its card and multi-series charts use distinct hues
- [ ] **DS-04**: Replace all `rounded-[--radius-*]` utilities with valid Tailwind v4 `rounded-(--radius-*)` syntax
- [ ] **DS-05**: Replace glass card surfaces with Soft UI elevation (card background plus layered shadow); reserve blur for mobile nav/sticky header
- [ ] **DS-06**: Add semantic success/warning/mood tokens and migrate the ~30 hard-coded Tailwind palette classes in achievements, admin, toast, and calendar
- [ ] **DS-07**: Unify icons on Lucide (dashboard KPIs match analytics); keep emoji only as mood data; colour KPIs only where polarity is meaningful
- [ ] **DS-08**: Codify the type scale, remove arbitrary font sizes, and normalise all page `h1`s to one size/weight
- [ ] **DS-09**: Introduce one shared page container with consistent max-widths and mobile gutters; achievements/wizard/analytics/admin align

### Accessibility

- [ ] **A11Y-01**: `<Select>` is ≥44px on mobile and uses 16px text below `md`
- [ ] **A11Y-02**: Focus ring uses the brand ring at full opacity and meets 3:1 against every surface
- [ ] **A11Y-03**: Dashboard gains an `h1` and every page gains a skip-to-content link targeting `main#main`
- [ ] **A11Y-04**: First-run and error CTAs use `<Button>` (44px target) instead of hand-rolled `h-8` classes
- [ ] **A11Y-05**: Calendar day numbers meet 4.5:1 in all intensity bands and use tokens, not `text-black`/`text-white`
- [ ] **A11Y-06**: Motion stays within 150–300ms and every hand-rolled transition/hover transform respects `prefers-reduced-motion`
- [ ] **A11Y-07**: Error toasts persist ≥8s or until dismissed, use `role="alert"`, and pause on hover/focus
- [ ] **A11Y-08**: Elements using `aria-label` carry a valid role (`group`/`tablist`) so labels are announced
- [ ] **A11Y-09**: Admin user rows are operable by keyboard with a labelled action
- [ ] **A11Y-10**: Search, wizard input, and select use 16px text on mobile to prevent iOS focus-zoom
- [ ] **A11Y-11**: Failed submits move focus to the first invalid field and fields expose `aria-describedby`
- [ ] **A11Y-12**: Input/control boundaries meet 3:1 in light and dark mode
- [ ] **A11Y-13**: Login, register, and reset screens each have a distinct form heading
- [ ] **A11Y-14**: "Keep me signed in" checkbox visual target matches the 44px row

### UX

- [ ] **UX-01**: History has a list-shaped loading skeleton instead of the dashboard skeleton
- [ ] **UX-02**: Raw `error.message` never reaches production UI; friendly copy plus console logging only
- [ ] **UX-03**: Analytics empty states use specific copy ("No entries in this range") instead of "No data"
- [ ] **UX-04**: Wizard "Save" is the primary action, "Add More Detail" is secondary, and the save label is consistent
- [ ] **UX-05**: Calendar renders `MonthNavigation` once and preserves focus across data load

### Data Correctness

- [ ] **DATA-01**: Analytics current/longest streak is computed from unfiltered date-only rows and uses the user's timezone
- [ ] **DATA-02**: Import skips/flag rows that duplicate an existing `(userId, localDate)` and a partial unique index prevents recurrence
- [ ] **DATA-03**: Import validates `date` before opening the transaction, returning 400 rather than 500 on garbage
- [ ] **DATA-04**: Regression tests cover the analytics range-vs-streak case and import duplicate-day behaviour

### Security

- [ ] **SEC-01**: Proxy matcher excludes only real static extensions, and `GET /api/admin/settings/[key]` enforces admin auth
- [ ] **SEC-02**: Invite codes use ≥64 bits of randomness

### API Robustness

- [ ] **API-01**: Admin user list validates `page`/`limit` and returns 400/fallback instead of 500 on non-numeric input
- [ ] **API-02**: Invite creation validates `expiresAt` as a real date and guards malformed JSON
- [ ] **API-03**: One shared JSON-body reader returns 400 on malformed/null bodies for invite, settings, profile, and feedback routes

### Performance

- [ ] **PERF-01**: Achievement checks use aggregate queries instead of loading full entry history on every write
- [ ] **PERF-02**: Admin stats use `groupBy`/`count` rather than loading all entries into memory
- [ ] **PERF-03**: Rate limiting stops issuing a table-wide DELETE per request; expired rows are cleaned separately

### Lean

- [ ] **LEAN-01**: Delete unreachable `src/app/api/health/route.ts`
- [ ] **LEAN-02**: Delete unused `fetchAllEntries`
- [ ] **LEAN-03**: Set `X-Entry-Count` on export and delete the redundant client CSV counter
- [ ] **LEAN-04**: Import seed mood/activity/weather constants from `types/mood.ts`
- [ ] **LEAN-05**: Remove or scope the unreferenced destructive `DELETE /api/seed`
- [ ] **LEAN-06**: Delete or adopt the unused `components/ui/mood-selector.tsx`

**Traceability:** all v2.0 requirements map to Phase 10.

## v2.1 Requirements

### Multiple Logs Per Day (Phase 11)

- [x] **ML-01**: Remove the one-entry-per-day block from the create API; repeated logs on the same local day succeed
- [x] **ML-02**: Schema/deploy removes the partial unique index without data loss; backfill drops it safely
- [x] **ML-03**: Quick Log supports repeated entries and removes the duplicate-day conflict/Edit-existing UI
- [x] **ML-04**: Calendar aggregates each day (count + average/dominant mood) and marks multi-log days
- [x] **ML-05**: Dashboard shows today's latest or aggregate plus a count
- [x] **ML-06**: Streak counts distinct logged days; analytics entry totals still count individual logs
- [x] **ML-07**: Import accepts multiple same-day entries; only ID conflicts remain
- [x] **ML-08**: Update tests and copy that assume one entry per day
- [x] **ML-09**: Multi-log UI remains accessible and touch-friendly

### PWA / Offline (Phase 12, safe by design)

- [ ] **PWA-01**: Manifest, PNG/maskable/apple icons, install prompt, and iOS Add to Home Screen guide
- [ ] **PWA-02**: Service worker caches static assets + offline page only; never authenticated HTML/API
- [ ] **PWA-03**: Per-user offline outbox with client mutation id and idempotent replay
- [ ] **PWA-04**: Conflict UI offers replace/keep/discard; no field-level merge
- [ ] **PWA-05**: Clear queue/cache/subscription on logout and user switch
- [ ] **PWA-06**: Reminder scheduler that runs in deployment, timezone/DST-aware; email first, web push optional with lifecycle cleanup
- [ ] **PWA-07**: Automated Playwright tests for offline replay, cross-user isolation, and expired-session handling

## v1.2 Requirements

Requirements for milestone v1.2 (UI Redesign). Each maps to roadmap phases.

### Layout & Navigation

- [ ] **UI-01**: Desktop sidebar navigation with icon + label links, collapsed/expanded states, and active route highlighting
- [ ] **UI-02**: Mobile bottom tab bar with 5 tabs, safe-area-aware, responsive breakpoint at 1024px
- [ ] **UI-03**: Route groups restructuring — `(app)` layout for authenticated pages, `(auth)` layout for login/register
- [ ] **UI-04**: Single shared nav config module consumed by both sidebar and bottom tabs
- [ ] **UI-05**: Responsive layout switching between sidebar (desktop) and bottom tabs (mobile)

### Infrastructure

- [ ] **UI-06**: Session/auth provider in root layout eliminating per-page useEffect auth boilerplate
- [x] **UI-07**: All 7+ pages migrated to new layout shell, Header boilerplate stripped
- [ ] **UI-08**: Cleanup — delete old `header.tsx`, remove unused dependencies

## v2 Requirements

(None deferred — this milestone covers the full UI redesign scope.)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Glassmorphism/frosted effects | Deferred — focus on layout + navigation structure first |
| Framer Motion or animation libraries | Overkill — CSS transitions sufficient for v1.2 |
| Drag-to-reorder sidebar | Not needed for 6 flat navigation items |
| Resizable sidebar | No value for a personal mood diary app |
| Full-page glass backgrounds | Extreme GPU cost on mobile devices |
| Swipe gestures between pages | Complex, conflicts with scroll |
| Admin-specific sidebar variant | Admin items shown conditionally in same sidebar |
| FAB button relocation | Handled in cleanup — FAB removed during page migration |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| UI-01 | Phase 6 | Pending |
| UI-02 | Phase 6 | Pending |
| UI-03 | Phase 5 | Pending |
| UI-04 | Phase 5 | Pending |
| UI-05 | Phase 6 | Pending |
| UI-06 | Phase 6 | Pending |
| UI-07 | Phase 7 | Complete |
| UI-08 | Phase 8 | Pending |

**Coverage:**
- v1.2 requirements: 8 total
- Mapped to phases: 8
- Unmapped: 0 ✓

---
*Requirements defined: 2026-07-13*
*Last updated: 2026-07-13 after initial definition*
