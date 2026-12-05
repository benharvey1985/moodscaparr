# UI/UX Audit — Moodscaparr

**Date:** 2026-12-05
**Scope:** `app/globals.css`, all design tokens, `app/(app)/*`, `app/auth/*`, `components/{ui,analytics,history,calendar,settings,wizard,achievements,admin,onboarding,feedback}`, shell/nav, error/loading states.
**Method:** Code + compiled-CSS inspection. Tailwind 4.3.2 was used to compile the utilities in question (not eyeballed); WCAG 2.x contrast ratios were computed from the actual OKLCH token values. Dev servers are running on :3000 and :5173, but every route is auth-gated, so no screenshots were taken — all findings below are deterministic from source.
**Baseline:** Soft UI Evolution, warm journal palette (`#92400E` primary, `#A16207` secondary, `#6366F1` accent, `#FFFBEB` bg), Lora headings + Raleway body, WCAG AA, 150–300 ms motion, breakpoints 375/768/1024/1440. Cross-checked against `ui-ux-pro-max` (`Diary & Journal App` palette, `Soft UI Evolution` style row).
**Verdict:** The interaction/engineering layer is good (thorough error, empty, loading, conflict and print handling). The **visual identity layer is essentially absent**. Against the stated design contract this is a 1/4 colour result and a 2/4 typography result, not a "close enough" implementation.

**Counts: 9 must fix · 19 should fix · 7 nice to have**

---

## Baseline conflict you must resolve first

The repo contains one design contract, `.planning/phases/06-layout-shell-session/06-UI-SPEC.md`, and it **ratifies the default shadcn theme** rather than the product palette:

- `06-UI-SPEC.md:24` — "Font: Geist Sans (body), Geist Mono (code)"
- `06-UI-SPEC.md:84-86` — dominant `oklch(1 0 0)`, accent `oklch(0.97 0 0)`
- `06-UI-SPEC.md:1-8` — `status: draft`, and `06-UI-SPEC.md:317-324` shows every checker dimension unchecked and `Approval: pending`
- Its own source note (`:104`) says it was "pre-populated from `app/globals.css`" — i.e. it described what already existed instead of defining the brand.

So the code is **compliant with an unapproved, default-theme-derived spec** and **non-compliant with the product design baseline**. Both statements are true; only one can be the contract. Everything in Must-fix 1–2 is blocked on that decision. If the team genuinely intends the neutral monochrome look, then close the UI-SPEC, delete the "warm journal" baseline, and drop M1/M2 — but do not ship both.

---

## Must fix

### M1 — Brand palette is not implemented anywhere
`app/globals.css:66-98` (light), `:118-149` (dark)

`grep` for `92400E`, `A16207`, `6366F1`, `FFFBEB`, `Lora`, `Raleway` across `app/`, `components/`, `lib/` returns **zero** hits. The live tokens are stock shadcn:

| Role | Contract | Shipped | Source |
|---|---|---|---|
| primary | `#92400E` (warm brown) | `oklch(0.205 0 0)` = `#171717` (near-black) | `globals.css:73` |
| background | `#FFFBEB` (warm cream) | `oklch(1 0 0)` = `#FFFFFF` | `:67` |
| muted | `#F8F3F0` (warm grey) | `oklch(0.97 0 0)` = `#F7F7F7` | `:77` |
| border | `#F1E8E2` (warm line) | `oklch(0.922 0 0)` = `#E5E5E5` | `:82` |
| ring | `#92400E` | `oklch(0.708 0 0)` = `#A1A1A1` | `:84` |
| accent | `#6366F1` (ink violet) | `oklch(0.97 0 0)` (another grey) | `:79` |

**Impact:** every screen the user sees is a grey-on-white default admin theme. There is no product identity, and the brand accent (violet) appears nowhere. The 60/30/10 split cannot be assessed because there is no 10% accent at all.
**Fix:** paste the contract palette into `:root` (and a warm dark equivalent), map `--ring` to `#92400E`, and replace the body radial gradient at `:171-177` (blue/teal `oklch(0.75 0.12 240)` / `oklch(0.7 0.15 180)`) with a warm amber wash — those gradients are actively fighting the warmth contract.

### M2 — Wrong typefaces; headings have no visual hierarchy
`app/layout.tsx:2,10-18`, `app/globals.css:10-12`

Only `Geist` and `Geist_Mono` are loaded. `--font-heading` is aliased to `var(--font-geist-sans)`, so `CardTitle` (`components/ui/card.tsx:41`) renders in the *same* face as body copy. Contract requires Lora headings + Raleway body: there is zero typographic separation between h-levels and paragraph text, which is why every screen reads as "admin dashboard" rather than "journal".
**Fix:** `next/font/google` → `Lora` + `Raleway`; set `--font-heading: var(--font-lora)`; keep `font-heading` where it already is. That single mapping makes every card title and page heading pick up Lora automatically.

### M3 — Chart palette is unreadable in both light and dark mode
`app/globals.css:85-89` / `:137-141`, consumed at `components/analytics/trends-tab.tsx:94,127,154,187,188,219`

`--chart-1`…`--chart-5` are five greys, defined once and reused for dark mode. Measured contrast:

| Token | Value | vs white card | vs dark card `#171717` |
|---|---|---|---|
| chart-1 (Mood Timeline, Sleep) | `#D4D4D4` | **1.48:1** ✗ | 12.09:1 |
| chart-2 (Day-of-Week, Activity bars) | `#737373` | 4.73:1 | 3.78:1 |
| chart-3 (Weather bars) | `#525252` | 7.80:1 | **2.29:1** ✗ |
| chart-4 (Energy line) | `#404040` | 10.39:1 | **1.73:1** ✗ |
| chart-5 (Stress line) | `#262626` | 15.12:1 | **1.18:1** ✗ |

WCAG 1.4.11 requires **3:1** for graphics needed to understand content. The primary mood-score line is effectively invisible on white; in dark mode the stress line disappears entirely. Energy vs Stress (chart-4 vs chart-5) differ only in lightness, so the two-series chart is also unreadable for low-vision users even where contrast passes.
**Fix:** define separate light and dark chart ramps from the brand hues (brown/amber/violet steps that each hold ≥3:1 against their own card colour), and give the two-series chart distinct hues, not two greys.

### M4 — Three `rounded-*` utilities compile to invalid CSS and silently kill corner radii
`components/entry-card.tsx:35`, `components/ui/loading-skeleton.tsx:7`, `app/auth/layout.tsx:10`

Compiled with Tailwind 4.3.2:
```
.rounded-\[--radius-moderate\]  { border-radius: --radius-moderate; }   /* invalid, dropped by browser */
.rounded-\(--radius-moderate\)  { border-radius: var(--radius-moderate); }
```
Tailwind v4 removed the bare-variable bracket shorthand. Worse, `cn()`/`twMerge` treats `rounded-[--radius-moderate]` as the winner over the Card's base `rounded-xl` (`card.tsx:15`), so the fallback radius is stripped too. Net effect: the auth card, every dashboard/history entry card, and all skeletons render with **square corners** while the rest of the app is rounded.
**Fix:** replace the three occurrences with `rounded-(--radius-moderate)`, `rounded-(--radius-standard)`, `rounded-(--radius-pill)`.

### M5 — `<Select>` is a 32 px touch target on mobile
`components/ui/select.tsx:16`

`h-8 … text-sm` with no responsive override, while `Input` correctly has `max-lg:h-11 md:text-sm` (`input.tsx:12`) and `Button` has `max-lg:h-11` (`button.tsx:24`). Every select in Settings, the wizard context step and the feedback dialog is 32 px tall on a phone — below the 44 px target the UI-SPEC itself mandates (`06-UI-SPEC.md:50`).
**Fix:** add `max-lg:h-11` and `text-base md:text-sm` to the select class string. One line, fixes all nine `<Select>` call sites.

### M6 — Focus indicator fails the 3:1 visibility requirement
`app/globals.css:84`, `components/ui/button.tsx:7` (`focus-visible:ring-3 focus-visible:ring-ring/50`)

`--ring` is `#A1A1A1` = **2.59:1** against the white page; the button then applies it at **50 % alpha**, dropping it to ~1.5:1. Keyboard users cannot reliably see where they are. WCAG 2.2 SC 2.4.11 (AA) requires a 3:1 contrast change; the contract's ring is `#92400E` (~9:1).
**Fix:** set `--ring` to the brand primary (M1 does this) and stop halving it: `focus-visible:ring-ring` on `button.tsx:7`, `input.tsx:12`, `select.tsx:16`, `textarea.tsx:13`. The `outline-ring/50` applied to `*` at `globals.css:167` has the same problem.

### M7 — Dashboard, the app's home screen, has no `h1` and there is no skip link
`app/(app)/dashboard/page.tsx:77` (`<h2>` greeting is the top heading); no skip-link anywhere in `app/layout.tsx` or `components/app-layout-client.tsx`

Screen-reader users land on a page whose document outline begins at level 2, and keyboard users must tab through the full sidebar (11 links + rail + footer menu) on every navigation before reaching content — the `<nav>` at `app-sidebar.tsx:56` precedes `<main>` in `app-layout-client.tsx:34`.
**Fix:** promote the greeting to `h1` (or add a visually-hidden `<h1>Dashboard</h1>`), add one `<a href="#main" class="sr-only focus:not-sr-only">Skip to content</a>` as the first body child, and `id="main"` on `<main>`.

### M8 — Hand-rolled primary buttons use `h-8` and bypass the Button component
`app/(app)/dashboard/page.tsx:187`, `app/(app)/dashboard/error.tsx:37`, `app/(app)/history/error.tsx:37`, `app/error.tsx:24`, `components/ui/error-boundary.tsx:53`

These re-implement the button styles inline (`inline-flex h-8 … bg-primary px-2.5 text-sm`). `h-8` = 32 px with no `max-lg` override, so the _first-run_ call to action ("Log Your First Mood") and every error-page recovery button are undersized on touch. They also already drifted from `button.tsx` (`px-2.5` vs the component's per-size padding, no `focus-visible` ring).
**Fix:** use `<Button render={<Link href="/wizard" />}>` (Base UI pattern already used elsewhere) and `<Button onClick={reset}>`; delete the duplicated class strings.

### M9 — Calendar heat-map day numbers fail AA at mid intensity
`components/calendar/calendar-heatmap.tsx:88-89`

`textColor = entry.intensity >= 8 ? "text-white" : "text-black"`. For intensity 4–7 the cell background is the "medium" shade, and measured ratios for the day number are:

- Positive medium `#008200` + black = **4.21:1** ✗
- Neutral medium `#9C6600` + black = **4.31:1** ✗
- Negative medium `#CC272E` + black = **3.90:1** ✗

The day number is the cell's only information, at `text-sm` (14 px) — needs 4.5:1. The 4–7 band is the most common intensity range, so this hits most filled cells.
**Fix:** use `text-white` for medium **and** dark shades (white is 4.88–5.38:1 on medium), or darken the medium ramp. Also move the colours to tokens (see S18).

---

## Should fix

### S1 — 30 hard-coded Tailwind palette colours outside the token system
`components/ui/toast.tsx:9-10`, `components/achievements/achievement-card.tsx:10-31`, `components/achievements/achievement-list.tsx:8-11`, `components/admin/admin-dashboard.tsx:123-146`, `components/admin/invite-codes.tsx:279`, `components/admin/sso-config.tsx:72`

`bg-green-50 / text-amber-700 / bg-blue-500 / text-purple-600 …` introduce a second, unrelated rainbow. They cannot follow a brand re-theme (M1), and the four achievement categories read as a different product from the warm journal. **Fix:** map achievement/variant categories onto the existing `--color-mood-*` and `--primary/--secondary` tokens; use `success`/`warning` semantic tokens if green/amber are genuinely needed (add them to `@theme` once, in `globals.css`).

### S2 — Same KPIs use emoji on one page and Lucide icons on another
`app/(app)/dashboard/page.tsx:108,114,120,126` (📊 ⭐ 🔥 📅) vs `components/analytics/overview-tab.tsx:95-98` (`Activity`, `Brain`, `Flame`)

"Total Entries", "Avg Mood Score" and "Current Streak" appear on both screens with different icon systems and different colours. Emoji also render inconsistently across Windows/Android/macOS. **Fix:** use the `overview-tab` Lucide set on the dashboard (it already imports `RefreshCw`, `Loader2`, `Heart`); keep emoji only for mood avatars, where it is data.

### S3 — KPI colours carry no meaning, and one is wrong
`components/analytics/overview-tab.tsx:97-98`

"Current Streak" is amber, "Longest Streak" is `text-mood-negative-medium` — the **red/negative** token on the best stat in the app. "Avg Mood Score" is green at any value. Colour here is decorative, so it teaches the user nothing and contradicts the mood legend used everywhere else.
**Fix:** colour only what has polarity (avg mood → positive/neutral/negative by value), leave counts and streaks in `text-foreground`.

### S4 — Motion exceeds the 150–300 ms budget and ignores `prefers-reduced-motion`
`app/(app)/dashboard/page.tsx:148` (`transition-all duration-500`), `components/quick-log.tsx:122,160` (`hover:scale-105`, `transition-all`, no `motion-reduce`), `components/wizard/step-mood-picker.tsx:53` (same), `components/theme-toggle.tsx:19-20` (`transition-all` on rotate/scale)

The contract is 150–300 ms; the streak bar animates for 500 ms. `motion-reduce:transition-none` exists in the UI primitives but not in these hand-rolled components, so "reduce motion" still gets hover zoom and rotation. **Fix:** `duration-300`, add `motion-reduce:transform-none motion-reduce:transition-none` to the four call sites (the pattern is already used correctly at `mood-selector.tsx:88`).

### S5 — Cards are glassmorphism, not Soft UI
`components/ui/card.tsx:15` (`bg-glass … ring-1 ring-foreground/10 backdrop-blur-md`), `globals.css:114-115,161-162`

The contract calls for Soft UI Evolution: soft multi-layer shadows, 8–12 px radius, clear elevation hierarchy. The build uses 72 % white + blur + 1 px ring, which is a different visual language and produces flat, edgeless surfaces (especially on the tinted body gradient). **Fix:** `bg-card` + `shadow-sm`/`shadow-md` (two-layer), reserve `bg-glass` for the mobile bottom nav / sticky header only.

### S6 — Four different page containers with three max-widths and two mobile paddings
`dashboard:74` & `history:76` (`max-w-3xl p-6`), `analytics:49` & `calendar:83` (`p-4 sm:p-6`), `settings:21` (`max-w-2xl p-4 sm:p-6`), `achievements:8` (`max-w-6xl px-4 py-8`), `admin:52` (`max-w-5xl p-6`), `wizard/page.tsx:10` (`px-4 py-8`)

Mobile gutters alternate between 16 px and 24 px depending on which tab you are on, and headings sit at different vertical offsets. `achievements` at `max-w-6xl` (1152 px) is visibly wider than everything else. **Fix:** one `<PageShell maxWidth="3xl|5xl">` (or a `page-container` class) with identical padding; let achievements use the same 5xl as analytics.

### S7 — 12 px is the second-most-used text size but is not in the declared scale
`globals.css` has no type scale; `06-UI-SPEC.md:58-63` declares only 14 / 16 / 20 / 28. Actual usage: `text-sm` ×205, **`text-xs` ×101**, `text-lg` ×31, `text-2xl` ×17, `text-xl` ×14, `text-base` ×8, plus `text-[10px]` (calendar emoji), `text-[0.875rem]` (duplicate of `text-sm`), `text-[0.8rem]` (button sm).

Page `h1`s are `text-2xl` = **24 px**, not the spec's 28 px display; six headings use `font-bold` (700) while 48 others use `font-semibold` (600) — including `achievements/page.tsx:9`, `wizard-edit.tsx:79`, `auth/layout.tsx:12` vs `settings:23`, `calendar:85`, `analytics:51`. **Fix:** codify the four spec sizes as `--text-*` tokens, replace the three arbitrary values, and normalise every page `h1` to one class string.

### S8 — History loading state renders the dashboard skeleton
`app/(app)/history/loading.tsx:1`

`import { DashboardSkeleton }` — the history page gets a 3xl dashboard-shaped skeleton with a stat row it does not have, then relayouts. **Fix:** add a `HistorySkeleton` (filter bar + list rows) or reuse the entry-card row shape from `DashboardSkeleton:26-37`.

### S9 — Toasts auto-dismiss in 4 s and errors are announced politely
`components/ui/toaster.tsx:32-34,47`

Every toast is removed after 4 s with no pause on hover/focus (WCAG 2.2.1 timing), and the live region is `aria-live="polite"` for **error** toasts too — a save failure can scroll past a screen-reader user. Delete/conflict failures are the app's most important messages. **Fix:** 8 s for errors (or no auto-dismiss on error), `role="alert"` on the error variant, and `onMouseEnter/onFocus` to pause the timer.

### S10 — `aria-label` on role-less `<div>`s is ignored by assistive tech
`app/auth/login/page.tsx:160`, `components/calendar/color-legend.tsx:17`, `components/history/filter-bar.tsx:21`, `components/admin/sso-config.tsx:37`

`aria-label` on a generic element has no accessible name to override; these four labels are never announced. The sibling patterns are correct (`analytics-tabs.tsx:36` and `date-range-filter.tsx:20` both add `role="tablist"`/`role="group"`). **Fix:** add `role="group"` to all four.

### S11 — Admin user rows are mouse-only
`components/admin/user-table.tsx:97-100`

`<TableRow className="cursor-pointer" onClick={…}>` is not focusable and has no key handler, so opening a user's detail dialog by clicking the row is impossible from the keyboard (the small "Manage" button at `:120-128` is the only accessible path, and it is unlabelled as to which user). **Fix:** remove the row `onClick` and make the row's primary cell a button/link, or add `tabIndex={0}` + `onKeyDown` for Enter/Space plus `aria-label="Open details for {name}"`.

### S12 — Raw `error.message` is shown to end users
`app/(app)/dashboard/page.tsx:177`, `app/(app)/analytics/page.tsx:80`, `app/(app)/calendar/page.tsx:108`, `app/error.tsx:20`, `components/ui/error-boundary.tsx:48`, `components/history/entry-list.tsx:67`

Server/network messages ("Failed to fetch", route errors, digest text) surface verbatim under headings like "Couldn't load entries". This is both poor copy and information leakage. **Fix:** show the friendly sentence only; log `error.message` to the console, or gate it behind `NODE_ENV !== "production"`.

### S13 — Generic empty/error copy in two places that had specific copy everywhere else
`components/analytics/overview-tab.tsx:120,141` — `No data`

Every other empty state in this app is well written ("No entries in this range… choose a wider date range", "Missing measurements are excluded from each average"). Best Day / Worst Day fall back to the two most generic words in the product. **Fix:** "No entries in this range" / "No mood recorded in this range".

### S14 — Three inputs render at 14 px and trigger iOS focus-zoom
`components/history/search-bar.tsx:44` (`text-sm`), `components/wizard/step-mood-picker.tsx:99` (`text-sm`), plus S5's select

Safari zooms the viewport whenever a focused field is under 16 px, so tapping search on a phone jumps the layout. `Input` already solves this (`input.tsx:12` uses `text-base md:text-sm`). **Fix:** match that pattern on the three raw `<input>`/`<select>` elements.

### S15 — Invalid forms never move focus to the failing field
`app/auth/login/page.tsx:110-148`, `components/settings/profile-form.tsx:146-195`

`aria-invalid` and inline messages are wired correctly (good), but on submit the user is left wherever they were, with the error potentially above the fold. **Fix:** `useForm({ shouldFocusError: true })` (the default — it is being defeated because these are client-side `onSubmit` validations that return early); for the login 401 path, focus the password field. Add `aria-describedby` to `profile-name` / `profile-streak-goal` (`:149`, `:179`) which currently have `aria-invalid` only.

### S16 — Wizard's primary action is the ghost button
`components/wizard/step-mood-picker.tsx:122-128`

"Save" is `variant="ghost"` and "Add More Detail" is the filled primary. Most users logging a mood want to be done, not to enter five optional fields; the visual hierarchy pushes them deeper. Also "Save" vs "Save Entry" (`step-reflection.tsx:47`) for the same action. **Fix:** make Save the primary and "Add More Detail" `variant="outline"`; use one label.

### S17 — Form-control boundaries are 1.26:1 (light) and ~1.3:1 (dark)
`app/globals.css:82-83` (`--border/--input: oklch(0.922 0 0)`), `:134-135`

An input's edge is the only thing marking where the control starts; 1.26:1 against white is below the 3:1 in WCAG 1.4.11. In dark mode `--border` is `oklch(1 0 0 / 10%)` over `#171717` ≈ 1.3:1. Placeholders carry no boundary. **Fix:** `--input` to the contract's `#F1E8E2` (or `--primary/40`), which is also what M1 will give you; add a 1 px `--ring`-tinted border on focus rather than relying on the ring alone.

### S18 — Calendar cells hard-code `text-black` / `text-white`
`components/calendar/calendar-heatmap.tsx:89`

Both are outside the token system, so a brand re-theme (M1/M9) leaves these two literal values behind, and they do not respond to dark mode. **Fix:** `text-primary-foreground` / `text-foreground` on the mood tokens, or a `--color-mood-on-light/on-dark` pair in `@theme`.

### S19 — Login screen has no "Sign in" heading
`app/auth/layout.tsx:12` (the only `h1` is the brand name), `app/auth/login/page.tsx:110`

A first-time visitor and a screen-reader user get "Moodscaparr" then a bare email field. Register and Reset Password inherit the same shell, so all three auth screens are indistinguishable in the accessibility tree and in browser tab history. **Fix:** add an `h2`/`h1` "Sign in" (and "Create account", "Reset password") above each form — the layout can take a `title` prop.

---

## Nice to have

### N1 — `components/ui/mood-selector.tsx` is dead code (161 lines)
Exported, never imported (`grep MoodSelector` finds only its own definition). Ironically it is the **better** implementation: `role="group"` + `aria-labelledby` (`:61-66`), `focus-visible` rings (`:88`), `aria-valuetext` on the range (`:118`), and it uses `text-foreground` on the light mood backgrounds. **Fix:** either adopt it in `step-mood-picker.tsx` (removing the duplicate a11y gaps) or delete it.

### N2 — Theme toggle animates rotation without a reduced-motion guard
`components/theme-toggle.tsx:19-20` — add `motion-reduce:transition-none`.

### N3 — Content caps at 1024 px, leaving ~200 px gutters per side at 1440
`analytics:49`, `admin:52`, `history:76`, `dashboard:74` — `max-w-3xl/5xl` were chosen for a laptop. At the declared 1440 breakpoint the layout does not scale. **Fix:** raise the analytics/admin containers to `max-w-6xl` and give the dashboard a 4-up KPI row above `xl`.

### N4 — Achievements and Wizard ignore the shared container
`achievements/page.tsx:8` (`max-w-6xl px-4 py-8`), `wizard/page.tsx:10` (`py-8`) — see S6; folds in once a shell exists.

### N5 — Calendar renders `MonthNavigation` twice in its own loading state
`app/(app)/calendar/page.tsx:93` (loading) and `:146` (inside `CalendarHeatmap`) — the control is duplicated and remounts when data arrives; keyboard focus on the prev/next arrow is lost. Render the nav once above the switch.

### N6 — "Keep me signed in" checkbox is 16 px
`app/auth/login/page.tsx:146` (`size-4`) — the wrapping `<label className="min-h-11">` does make the hit area 44 px, so this is cosmetic, but the visual target reads as too small next to 44 px inputs. Use `size-5` + `accent-primary`.

### N7 — `min-h-11` is re-declared at ~20 call sites although `Button` already applies `max-lg:h-11`
`button.tsx:24-33`; e.g. `history/page.tsx:87,108,118`, `analytics/page.tsx:53,57,82`. Harmless today, but it means a future change to the Button height will not propagate. Delete the call-site overrides once S6's shell lands.

---

## What is already good (do not regress)

- **Chart accessibility is above average:** every chart has `accessibilityLayer` + `title` (`trends-tab.tsx:81,122,149,177,210,240`), plus a `<details>` data-table fallback with `caption` and `sr-only` (`chart-data-table.tsx:20-43`). This is the right pattern — the problem is purely the palette.
- **Empty / error / loading coverage is thorough** across dashboard, history, analytics, calendar, reflections, admin, with `role="alert"` / `role="status"` and retry affordances (`entry-list.tsx:78-103`, `calendar/page.tsx:69-136`).
- **`aria-live` on the month label** with `aria-atomic` (`month-navigation.tsx:36`) and arrow-key/Home/End tablist support (`analytics-tabs.tsx:22-33`, `admin/page.tsx:38-49`).
- **Print support** (`globals.css:183-270`) including `break-inside: avoid`, safe-area padding on every edge, and `env(safe-area-inset-*)` on the bottom nav (`mobile-bottom-nav.tsx:20`).
- Icon-only buttons almost always carry `aria-label` with context ("Edit {mood} entry from {date}", `entry-card.tsx:58`).

---

## Pillar snapshot

| Pillar | Score | One-line reason |
|---|---|---|
| Copywriting | 3/4 | Specific, human copy in most states; generic "No data"/"An unexpected error occurred" and raw `error.message` in ~8 places |
| Visuals | 2/4 | No brand identity, glass instead of soft elevation, emoji/Lucide icon split, no typographic hierarchy |
| Color | **1/4** | Contract palette 0 % implemented; chart palette fails in both modes; ring 2.59:1; 30 hard-coded palette classes |
| Typography | 2/4 | Wrong families (M2), 7 sizes + 3 arbitrary values, 12 px is undeclared, bold/semibold mix |
| Spacing | 2/4 | Mostly on a 4 px grid, but 4 containers / 2 mobile gutters, and the radius system does not render (M4) |
| Experience Design | 3/4 | Strong state handling and dialogs; focus visibility, skip link, keyboard-inaccessible admin rows, iOS zoom |

**13/24.** The engineering quality is genuinely higher than the score suggests; the visual contract is genuinely absent.

*Skipped: authenticated screenshots (login-gated), so hover/focus behaviour was read, not observed; admin and feedback flows were skimmed for palette/keyboard only, not state-cycled. Risk: if the neutral theme is intentional, M1/M2/S1/S5/S7 collapse into "close the UI-SPEC and update the baseline" — decide that before any of this is actioned.*
