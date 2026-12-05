---
phase: 10
slug: product-grade-brand-accessibility-and-correctness-hardening
status: approved
shadcn_initialized: true
preset: base-ui
created: 2026-12-05
---

# Phase 10 — UI Design Contract

> Supersedes the draft `06-UI-SPEC.md` (which ratified stock shadcn). Source of truth for the warm-journal direction confirmed 2026-12-05.

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (Base UI primitives) |
| Component library | Base UI + shadcn wrappers |
| Icon library | Lucide only (emoji allowed only as mood data) |
| Heading font | Lora (600) via `next/font/google` |
| Body font | Raleway (400/500) via `next/font/google` |
| Style | Soft UI Evolution — warm surfaces, layered soft shadows, no glass cards (blur allowed on nav chrome: mobile nav, sticky header, desktop sidebar, dropdown, sheet) |

## Color Tokens

Light:

| Token | Value | Usage |
|---|---|---|
| `--background` | `#FFFBEB` | Page (60%) |
| `--foreground` | `#1C1917` | Body text |
| `--card` | `#FFFFFF` | Cards/surfaces (30%) |
| `--muted` | `#F8F3F0` | Secondary surfaces |
| `--border` | `#F1E8E2` | Dividers |
| `--input` | `#78716C` | Control edges (≥3:1 against card; overrides the lighter `#F1E8E2` border value) |
| `--primary` | `#92400E` | Primary CTA, focus ring |
| `--primary-foreground` | `#FFFFFF` | Text on primary |
| `--secondary` | `#A16207` | Secondary emphasis |
| `--accent` | `#6366F1` | Selected state, active nav indicator (10%) |
| `--destructive` | `#DC2626` | Destructive only |
| `--ring` | `#92400E` | Focus ring, full opacity |

Dark:

| Token | Value | Usage |
|---|---|---|
| `--background` | `#1C1917` | Page |
| `--foreground` | `#FAFAF9` | Body text |
| `--card` | `#292524` | Cards/surfaces |
| `--muted` | `#2A2523` | Secondary surfaces |
| `--border` | `#57534E` | Dividers |
| `--input` | `#A8A29E` | Control edges (≥3:1 against card) |
| `--primary` | `#D97706` | Primary CTA |
| `--primary-foreground` | `#1C1917` | Text on primary |
| `--secondary` | `#FBBF24` | Secondary emphasis |
| `--accent` | `#818CF8` | Selected state, active nav indicator |
| `--destructive` | `#F87171` | Destructive only |
| `--ring` | `#D97706` | Focus ring, full opacity |

Chart ramps (each ≥3:1 against its own card; multi-series use hue, not lightness):

| Token | Light | Dark |
|---|---|---|
| `--chart-1` | `#92400E` | `#FBBF24` |
| `--chart-2` | `#A16207` | `#F59E0B` |
| `--chart-3` | `#6366F1` | `#A5B4FC` |
| `--chart-4` | `#0F766E` | `#5EEAD4` |
| `--chart-5` | `#BE123C` | `#FDA4AF` |

Semantic extras: `--success` `#15803D` / dark `#4ADE80`; `--warning` `#B45309` / dark `#FBBF24`. Mood tokens keep existing dark/medium/light variants; add `--mood-on-light: #1C1917`, `--mood-on-dark: #FFFFFF`.

Accent reserved for: active nav item indicator, selected chart series, focused tab underline, link hover. Never for primary buttons or decorative fills.

## Typography

| Role | Size | Weight | Line height |
|---|---|---|---|
| Caption | 12px | 500 | 1.5 |
| Label | 14px | 500 | 1.5 |
| Body | 16px | 400 | 1.6 |
| Heading (h2/h3) | 20px | 600 (Lora) | 1.3 |
| Display (page h1) | 28px | 600 (Lora) | 1.2 |

All page `h1`s use the Display role and `font-heading`. Remove arbitrary `text-[0.8rem]` / `text-[0.875rem]` / `text-[10px]`.

## Spacing & Radius

4/8px scale: 4, 8, 16, 24, 32, 48, 64. Page gutter 16px below `sm`, 24px at `sm`+. Control radius 10px (`--radius-standard`), card radius 12px (`--radius-moderate`), pill 999px (`--radius-pill`). Radius utilities must use `rounded-(--radius-*)` syntax.

One page shell: `max-w-5xl` for dashboard/history/settings, `max-w-6xl` for analytics/admin/achievements, identical padding, page title block aligned.

## Interaction Contract

- Touch targets ≥44×44px below `lg`; Select, inputs, and CTAs included.
- Focus ring: `focus-visible:ring-ring` at full opacity, ≥3:1.
- Motion 150–300ms; hover scale/rotate and transitions guarded with `motion-reduce:*`.
- Error toasts: `role="alert"`, no auto-dismiss before 8s, pause on hover/focus.
- Skip link first in body: `Skip to content` → `main#main`. Dashboard renders a single `h1`.
- Charts keep `accessibilityLayer`, `title`, and the `<details>` data-table fallback.

## Copy Contract

| Element | Copy |
|---|---|
| Primary CTA | `Log your mood` |
| Wizard primary | `Save entry` (primary); `Add more detail` (outline) |
| Empty state heading | `No entries in this range` |
| Empty state body | `Try a wider date range, or log your first mood.` |
| Error state | `Something went wrong. Try again.` (no raw `error.message`) |
| Destructive confirmation | `Delete entry: This can't be undone.` |
| Auth headings | `Sign in`, `Create account`, `Reset password` |

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-05 by user brand-direction decision (warm journal).
