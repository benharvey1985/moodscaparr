# Phase 10 — Research

**Researched:** 2026-12-05
**Question:** What do we need to know to plan the warm-journal + audit-hardening phase well?
**Sources:** `.planning/research/audit-uiux.md`, `.planning/research/audit-ponytail.md`, live source inspection.

## 1. Current state

- Design tokens in `app/globals.css` are stock shadcn greys; no brand hex, Lora, or Raleway exists in `app/`, `components/`, `lib/`.
- `--font-heading` aliases Geist Sans, so card/page headings share the body face.
- Chart tokens are five greys reused in dark mode; measured contrast fails 3:1 in both themes.
- Glass card treatment (`bg-glass`, `backdrop-blur-md`) contradicts the Soft UI contract.
- Three `rounded-[--radius-*]` utilities compile to invalid CSS and strip fallback radius via `twMerge`.
- Interaction/state engineering is strong: chart `accessibilityLayer` + data-table fallbacks, empty/error/loading coverage, print styles, safe-area padding. Do not regress these.
- Backend is security-conscious (IDOR checks, advisory locks, serializable invite transactions, last-admin guards) but has three concrete gaps: range-filtered streak, duplicate-day import, dotted-path middleware exclusion.

## 2. Technical approach by area

### Design system
- Rewrite `:root` and `.dark` token blocks from `10-UI-SPEC.md`; map `@theme inline` entries so `bg-primary`, `text-muted-foreground`, `ring-ring`, `font-heading` resolve.
- Replace the body radial gradient with a static warm wash; no animated gradients.
- `app/layout.tsx`: `next/font/google` Lora + Raleway, expose `--font-lora` / `--font-raleway`, set `--font-heading: var(--font-lora)` and body default to Raleway.
- Card primitive: `bg-card border border-border shadow-sm` (+ `shadow-md` on hoverable surfaces); remove `bg-glass` from cards.
- Add semantic `success` / `warning` / `mood-on-*` tokens; migrate hard-coded palette classes.
- Page shell: one component or class composition with `max-w` variant and consistent mobile gutters; migrate dashboard/history/settings/analytics/admin/achievements/wizard.
- Type scale tokens: caption 12 / label 14 / body 16 / heading 20 / display 28; delete arbitrary values.

### Chart & calendar
- Define light/dark chart ramps (brown/amber/indigo/teal/rose) with >=3:1 against card.
- Recharts consumers already reference `var(--chart-N)`; changing tokens is sufficient except where colours are passed as literals.
- Calendar: use mood tokens plus `--mood-on-light` / `--mood-on-dark`; choose text colour by measured luminance, not an intensity cut-off.

### Accessibility
- Focus ring: full-opacity `ring-ring`; remove `/50` from button/input/select/textarea and global `outline-ring/50`.
- Select: add `max-lg:h-11 text-base md:text-sm`; same 16px-mobile rule for raw search/wizard inputs.
- Dashboard: add visually-hidden or visible `h1`; add skip link as first body child and `id="main"` on `<main>`.
- Admin table: remove row `onClick`, make primary cell a button with `aria-label`, or add `tabIndex=0` + Enter/Space.
- Toaster: error variant persistent >=8s or manual dismiss, `role="alert"`, pause timer on hover/focus.
- Forms: focus first invalid field on submit; add `aria-describedby` for profile fields; add `role="group"` where `aria-label` is used on generic elements.
- Auth pages: pass a title into the auth layout so each screen has a unique heading.

### Data correctness
- Analytics: compute streak from an unfiltered `{ localDate, date }` query and pass the user timezone; keep range filter for averages/frequency/best-worst.
- Import: normalize each row first; inside the transaction check for an existing `(userId, localDate)` and count a conflict instead of creating; keep idempotent update path for rows with ids.
- Schema: add a raw partial unique index on `("userId","localDate") WHERE "localDate" IS NOT NULL` via migration; Prisma cannot express partial unique indexes.
- Validate `date` with the same ISO/date refinement before the transaction so bad input is 400, not 500.
- Tests: analytics route with a streak longer than the requested range; import with an existing day (no duplicate, conflict reported).

### Security & API
- `proxy.ts`: replace `.*\..*` with a static-extension alternation; keep `/api/auth`, `/api/health`, `_next`, `auth` exclusions.
- `GET /api/admin/settings/[key]`: `requireAdmin`/session + role check identical to PUT.
- Admin list: validate `page`/`limit` with `Number.isFinite` before clamping.
- Invite: `expiresAt` `.refine` with `Date.parse`; wrap JSON read; increase code to `randomBytes(8)`.
- Add `readJson(request)` helper returning `{ ok, data }`; use in invite, settings, profile, feedback.

### Performance
- Achievements: replace full-history `findMany` with `count`/`groupBy` plus a date-only streak query; only load reflections/activities when a badge needs them.
- Admin stats: `moodEntry.groupBy({ by: ["category"], _count: true })` + `count()`.
- Rate limit: remove table-wide `DELETE`; let the upsert reset expired keys and clean only the current key.

### Lean
- Delete `src/app/api/health/route.ts` (unreachable duplicate), `fetchAllEntries`, seed constant copies, `DELETE /api/seed` (or scope it), and `components/ui/mood-selector.tsx` (or adopt it in the wizard).
- Set `X-Entry-Count` on export and delete `countCsvEntries` plus its branch.

## 3. Ordering constraints

1. Tokens + fonts first (visual work depends on them).
2. Shared primitives (button/input/select/card/toaster/page shell) before page-level fixes.
3. Data/schema fixes and tests are independent of UI work and can run in parallel.
4. Security/API fixes are independent.
5. Lean deletions last, after call sites are settled.

## 4. Risks & edge cases

- `twMerge` silently drops the base radius when an invalid `rounded-[--…]` class is present — verify compiled CSS, not just class strings.
- Dark-mode contrast must be computed independently; light values do not carry over.
- A partial unique index will fail to apply if duplicate `(userId, localDate)` rows already exist — migration must detect/report duplicates first (backfill script already reports them).
- Import conflict semantics must keep v2 idempotent updates working; only create-without-id should skip.
- Streak query on large histories should select only two columns.
- Removing row `onClick` can break the admin “click row to open” expectation; keep the explicit Manage action and make it labelled.
- `commit_docs` is false; no automatic planning commits.

## 5. Validation strategy

- Static: `rm -rf .next` then `npm run typecheck` (stale `.next/types/* 2.ts` duplicates currently make typecheck fail on generated files, not app code), full ESLint, `npx prisma validate`.
- Tests: full `npm test`; add analytics range-vs-streak and import duplicate-day tests.
- Build: `next build`; Docker build only if Docker files change (they should not).
- Data: `prisma db push` against a disposable Postgres, migration/index present.
- Browser: light/dark at 375/768/1024/1440; keyboard tab through nav, skip link, dialogs, admin rows; reduced-motion emulation; verify chart/calendar contrast and 44px targets.
- Assertions: `grep` for brand hex/fonts, absence of `rounded-[--`, `error.message` in UI, raw palette classes; header `X-Entry-Count` present.
