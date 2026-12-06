# Phase 12: Installable PWA with safe offline logging — Research

**Researched:** 2026-12-05
**Domain:** Next.js 16 App Router PWA, service worker caching, client-side offline outbox, idempotent API replay, in-process reminder scheduler
**Confidence:** HIGH on Next.js/stack mechanics (read the bundled Next 16 docs and repo code); MEDIUM on iOS/Safari storage-eviction behaviour (not re-verified against Apple docs this session); HIGH on the conflict/idempotency design (fits existing Prisma/better-auth patterns).

## Summary

Phase 12 is not a "PWA plugin" phase. The risky parts are (a) not breaking the auth proxy and Docker/standalone deployment, (b) never caching authenticated HTML/API responses, and (c) replaying queued creates exactly once. Everything else (manifest, icons, install prompt, offline page) is additive.

Two deployment facts dominate the plan:

1. **`proxy.ts` runs on every request, including `public/` files.** The bundled Next 16 docs state this explicitly and warn that auth redirects can unintentionally block CSS/JS/images. `manifest.webmanifest` and `offline.html` are not in the current extension whitelist and would be redirected to `/auth/login` before login — silently breaking installability and the offline fallback. They must be added to the matcher exclusion.
2. **Standalone output does not copy `public/`.** The Dockerfile copies `.next/standalone` and `.next/static` but not `public/`, and `instrumentation.ts` is not copied into the builder stage at all. A hand-written `public/sw.js`, manifest icons, and `public/offline.html` will 404 in production unless the Dockerfile is updated.

The clean design is: manifest as `app/manifest.ts` (auto-linked by Next), icons + `offline.html` + `sw.js` in `public/`, a cache-first service worker only for `/_next/static/*` and `/icons/*`, network-only for navigations and `/api/*`, and an IndexedDB outbox keyed by user id. Server idempotency uses a nullable `clientMutationId` with `@@unique([userId, clientMutationId])` and a `findFirst`-then-create pattern that catches `P2002` and returns the existing row. The reminder scheduler is started from `instrumentation.ts` (Node runtime only) with a `globalThis` guard, a database `ReminderDelivery` claim per `(userId, localDate)` to make it idempotent across processes/ticks, and `localHour >= reminderHour` to survive DST spring-forward.

**Primary recommendation:** Ship a static-first PWA (manifest route + public icons/offline/sw), keep the service worker deliberately dumb (only immutable static assets get cached), put all offline correctness in an IndexedDB outbox plus server-side idempotency, and run Playwright against a production build with Chromium for the offline/SW tests.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|---|---|---|---|
| Manifest, icons, theme metadata | Static / CDN + Frontend Server | — | `app/manifest.ts` is a Next metadata route; icons are static files. No user data. |
| Install prompt + iOS guide | Browser / Client | — | `beforeinstallprompt` and `matchMedia('(display-mode: standalone)')` are browser-only. |
| Service worker caching | Browser / Client | Static / CDN | SW runs in the browser; it may only cache same-origin immutable static assets + the public offline page. |
| Offline outbox | Browser / Client (IndexedDB) | — | Queue must survive reloads and be readable while offline; one store, namespaced by `userId`. |
| Idempotent replay | API / Backend | Database / Storage | Uniqueness must be enforced by Postgres, not the client. |
| Conflict detection UI | Browser / Client | API / Backend | Compare queued payloads against the list the client already knows; resolve through existing POST/PUT/DELETE APIs. |
| Logout / user-switch cleanup | Browser / Client | — | Clears IndexedDB, scoped localStorage, and React Query cache. |
| Reminder scheduler | API / Backend (Node process) | Database / Storage | `instrumentation.ts` runs in the Next server process; DB claim makes it idempotent. |
| Email delivery | External service (Resend) | API / Backend | Reuse the existing `lib/email.ts` Resend call pattern. |
| Offline/isolation tests | Test / CI tier | — | Playwright drives a production build; DB inspection for exactly-once assertions. |

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Reminders: email-only for v1.** Web push is deferred (iOS requires installed PWA + permission and adds a large lifecycle surface). `PWA-06` explicitly allows email-first.
- **Scheduler runs inside the existing app container.** A guarded `setInterval`/loop started from the server entrypoint (or a dedicated worker module in the same process), idempotent per UTC hour/day, timezone + DST aware per user. No new container unless research proves the existing process cannot host it.
- **Offline logging: creates only.** Queue only new mood log creates. Offline edits/deletes are out of scope; the UI disables them offline.
- **Replay is idempotent via a client mutation id.** Outbox items carry a UUID; the server stores it on the entry (or a small idempotency table) and returns the existing row on duplicate replay. No duplicate logs from retries.
- **Service worker caches static assets + an offline page only.** Never authenticated HTML or API responses. No `next-pwa`/webpack plugin; hand-write a minimal SW served from `public/` and registered client-side.
- **Queue is per-user and cleared on logout/user switch.** Key by user id; clear queue, caches, and any push subscription on sign-out.
- **Conflicts: replace / keep / discard.** No field-level merge. Conflict is detected when a queued create would duplicate an existing known log (same local day + identical payload) or when a queued item fails validation on replay.
- **PWA install affordance** is additive: manifest + icons + `beforeinstallprompt` handling; iOS shows an explicit Share → Add to Home Screen guide.
- **No Lighthouse PWA score target.** Correctness and isolation are the success criteria.

### Claude's Discretion
- None explicitly recorded beyond the above.

### Deferred Ideas (OUT OF SCOPE)
- Web push notifications and subscription lifecycle (email-first v1).
- Offline edit/delete with conflict merge.
- Per-entry offline photos/attachments.
- Lighthouse PWA scoring.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|---|---|---|
| PWA-01 | Manifest, PNG/maskable/apple icons, install prompt, iOS Add to Home Screen guide | `app/manifest.ts`, `public/icons/*` (incl. `apple-touch-icon.png`), `components/pwa/install-prompt.tsx`; proxy exclusion for `/manifest.webmanifest`. |
| PWA-02 | Service worker caches static assets + offline page only; never authenticated HTML/API | `public/sw.js` cache-first only for `/_next/static/*` and `/icons/*`; network-only for navigations and `/api/*`; `public/offline.html`; SW registered in production only. |
| PWA-03 | Per-user offline outbox with client mutation id and idempotent replay | IndexedDB store keyed by `userId`; `clientMutationId` on `MoodEntry` with `@@unique([userId, clientMutationId])`; POST returns existing row on replay. |
| PWA-04 | Conflict UI offers replace/keep/discard; no field-level merge | `lib/offline/conflict.ts` + `components/offline/conflict-dialog.tsx`; Replace→PUT existing, Keep→POST with new UUID, Discard→delete queue item. |
| PWA-05 | Clear queue/cache/subscription on logout and user switch | Extend `lib/session-cleanup.ts`; `OfflineProvider` purges other users' outbox items on mount (covers login/social/user switch); `nav-user.tsx` + `delete-account.tsx` clear the current user's items; no push subscription exists (deferred). |
| PWA-06 | Reminder scheduler that runs in deployment, timezone/DST-aware; email first | `instrumentation.ts` → `lib/reminders/scheduler.ts`; `ReminderDelivery` unique claim; `localHour >= reminderHour`; Resend email. |
| PWA-07 | Automated Playwright tests for offline replay, cross-user isolation, expired session | `playwright.config.ts` + `e2e/*.spec.ts`; production build; Chromium + Pixel 5; Prisma session manipulation. |
</phase_requirements>

## Standard Stack

### Core (already installed — no new runtime dependency)

| Library | Version | Purpose | Why standard |
|---|---|---|---|
| Next.js | 16.2.10 `[VERIFIED: node -e require('next/package.json').version]` | App Router, metadata routes, proxy, instrumentation | Project framework. |
| React | 19.2.4 | Client components, `useSyncExternalStore` | Project framework. |
| Prisma Client | 7.8.0 `[VERIFIED: node -e require('@prisma/client/package.json').version]` | `MoodEntry` idempotency constraint, `ReminderDelivery` claim | Existing ORM. |
| better-auth | 1.6.23 | Sessions on sign-out / expired-session replay | Existing auth. |
| @tanstack/react-query | 5.101.2 | Invalidate cached mood data after replay | Existing data layer. |
| date-fns | 4.4.0 | Not required for reminder timezone math (Intl is sufficient) | Existing dependency. |
| zod | 4.4.3 | Validate `clientMutationId`, reminder profile fields | Existing validation layer. |

### Supporting (new)

| Library | Version | Purpose | When to use |
|---|---|---|---|
| `@playwright/test` | 1.65.2 `[VERIFIED: npm registry]` | PWA-07 E2E tests | Dev-only. Install with `npm i -D @playwright/test`; browsers with `npx playwright install chromium`. |

### Alternatives Considered

| Instead of | Could use | Tradeoff |
|---|---|---|
| Hand-written `public/sw.js` | Serwist / next-pwa | Next's own PWA guide says Serwist currently requires webpack configuration; CONTEXT forbids the plugin. Hand-written SW is smaller and avoids build coupling. |
| Raw IndexedDB helper | `idb` package | `idb` is a tiny convenience wrapper, but this phase needs one object store; a ~60-line promise wrapper avoids a new production dependency. |
| `app/manifest.ts` | `public/manifest.webmanifest` | Both work. The metadata route is auto-linked by Next (source inspection: `staticImagesMetadata.manifest`), avoids a manual `metadata.manifest`, and is the documented App Router path. Static file is the fallback if the route ever misbehaves. |
| DB `clientMutationId` column | Separate `ClientMutation` table | A column + composite unique is one index and one fewer write. A separate table survives entry deletion but is unnecessary for v1. |

**Installation:**
```bash
npm i -D @playwright/test
npx playwright install chromium
```

**Version verification:** `npm view @playwright/test version` → `1.65.2`; repository `github.com/microsoft/playwright`; first published 2020-09-24. `[VERIFIED: npm registry]`

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---|---|---|---|---|---|---|
| `@playwright/test` | npm | ~5 yrs (2020-09-24) | Very high (Microsoft) | `github.com/microsoft/playwright` | `[OK]` | Approved (devDependency) |

**Packages removed due to slopcheck [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** none.

> `slopcheck install @playwright/test` returned `[OK]`. It installs the package as part of its check, so the research session reverted `package.json`/`package-lock.json` afterwards. The plan must add it explicitly as a **devDependency**: `npm i -D @playwright/test`. `[VERIFIED: slopcheck]`

No production dependency is added in this phase.

## Architecture Patterns

### System Architecture Diagram

```
Browser (installed PWA / tab)
│
├─ app/layout.tsx ───────────────► <link rel="manifest"> + apple icon + theme
├─ RegisterServiceWorker (prod) ─► navigator.serviceWorker.register('/sw.js')
│
├─ Navigation request ───────────► SW fetch handler
│                                   ├─ mode === 'navigate' → network-only
│                                   │     └─ network failure → /offline.html
│                                   └─ /_next/static/*, /icons/* → cache-first
│                                         (runtime cache, versioned name)
│
├─ /api/* request ───────────────► SW does NOT intercept (network only)
│
├─ Quick Log / Wizard (online) ──► POST /api/mood-entries
│                                   └─ success → optimistic update + invalidate
│
├─ Quick Log / Wizard (offline) ─► lib/api/mood-entries.ts catches network error
│                                   └─ enqueue IndexedDB outbox item
│                                        { id: clientMutationId, userId, payload }
│
├─ OfflineProvider ───────────────► triggers on: online, visibilitychange,
│                                   focus, manual retry, mount after login
│                                   └─ replayOutbox(userId)
│                                        ├─ fetch known entries (conflict check)
│                                        ├─ POST each item (idempotent)
│                                        └─ classify: pending/auth/conflict/failed
│
├─ Conflict Dialog ───────────────► Replace → PUT existing entry
│                                   Keep    → POST with new UUID
│                                   Discard → delete outbox item
│
└─ Sign out / user switch ───────► clear IndexedDB outbox (scoped),
                                    React Query cache, scoped localStorage,
                                    non-static SW caches; keep static cache

Server (one Next container)
│
├─ proxy.ts ─────────────────────► auth gate (exclude manifest/offline/sw)
├─ app/api/mood-entries POST ────► idempotent create (clientMutationId)
│                                   └─ Prisma MoodEntry
├─ instrumentation.ts (nodejs) ──► startReminderScheduler() [globalThis guard]
│                                   └─ every 5 min: runReminderSweep()
│                                        ├─ profile.remindersEnabled + timezone
│                                        ├─ localHour >= reminderHour
│                                        ├─ skip if entry exists today
│                                        ├─ claim ReminderDelivery(userId, localDate)
│                                        └─ send Reminder email via Resend
└─ entrypoint.sh ────────────────► prisma db push → node server.js
```

### Recommended Project Structure

```
app/
├── manifest.ts                         # new: manifest metadata route
├── layout.tsx                          # modify: manifest/apple metadata + register SW
├── (app)/layout.tsx / components/app-layout-client.tsx
│                                       # modify: mount OfflineProvider + InstallPrompt
├── (app)/settings/page.tsx             # modify: ReminderSettings + InstallAppCard
└── api/mood-entries/route.ts           # modify: idempotent POST

components/
├── offline/
│   ├── offline-provider.tsx            # new: triggers, store subscription, banner
│   ├── outbox-banner.tsx               # new: offline/pending/auth/conflict state
│   └── conflict-dialog.tsx             # new: replace/keep/discard
├── pwa/
│   ├── register-service-worker.tsx     # new: production-only registration
│   └── install-prompt.tsx              # new: beforeinstallprompt + iOS guide
└── settings/
    ├── reminder-settings.tsx           # new: toggle + hour
    └── install-app.tsx                 # new: install card

lib/
├── offline/
│   ├── db.ts                           # new: IndexedDB open/CRUD
│   ├── types.ts                        # new: OutboxItem
│   ├── conflict.ts                     # new: pure payload equality
│   ├── replay.ts                       # new: replay + classification
│   └── store.ts                        # new: useSyncExternalStore state
├── reminders/
│   ├── schedule.ts                     # new: local hour + due predicate (pure)
│   ├── sweep.ts                        # new: per-user claim + send (testable)
│   └── scheduler.ts                    # new: interval + guards
├── api/mood-entries.ts                 # modify: network-failure enqueue
├── mood-validation.ts                  # modify: clientMutationId
├── session-cleanup.ts                  # modify: outbox + cache cleanup
├── email.ts                            # modify: sendReminderEmail
└── api/profile.ts                      # modify: reminder fields

public/
├── sw.js                               # new: hand-written service worker
├── offline.html                        # new: self-contained branded page
└── icons/
    ├── icon-192.png                    # new
    ├── icon-512.png                    # new
    ├── maskable-512.png                # new
    └── apple-touch-icon.png            # new: 180x180 PNG, referenced by metadata.icons.apple

instrumentation.ts                      # new: start scheduler (nodejs only)
playwright.config.ts                    # new
e2e/                                    # new
tests/                                  # new pure tests
```

### Pattern 1: Manifest as a metadata route

**What:** `app/manifest.ts` returns a `MetadataRoute.Manifest`; Next serves it at `/manifest.webmanifest` and links it because the manifest file convention sets `metadata.manifest` automatically.
**When to use:** Always in App Router; it keeps manifest values typed and versioned with the app.

```ts
// app/manifest.ts
import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Moodscaparr",
    short_name: "Moodscaparr",
    description: "Track your daily moods and discover patterns",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFBEB",
    theme_color: "#92400E",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
```

`[CITED: node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/manifest.md:8-35]`; `[CITED: node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md:20-52]`; auto-link verified by inspecting `node_modules/next/dist/build/webpack/loaders/metadata/discover.js:67-71`.

**Icon generation (macOS, verified in this session):**

```bash
mkdir -p public/icons
sips -s format png -z 192 192 public/app-icon.svg --out public/icons/icon-192.png
sips -s format png -z 512 512 public/app-icon.svg --out public/icons/icon-512.png
sips -s format png -z 180 180 public/app-icon.svg --out public/icons/apple-touch-icon.png
sips -s format png -z 410 410 public/app-icon.svg --out /tmp/icon-410.png
sips -p 512 512 --padColor FFFBEB /tmp/icon-410.png --out public/icons/maskable-512.png
```

The 410→512 pad gives the maskable icon the required safe zone. Commit the PNGs; do not generate them at build time.

### Pattern 2: Deliberately dumb service worker

**What:** Cache only same-origin, immutable static assets. Never cache HTML or API responses.
**When to use:** Any auth'd app where cross-account cache leakage is unacceptable.

```js
// public/sw.js
const CACHE = "moodscaparr-static-v1"
const OFFLINE_URL = "/offline.html"
const PRECACHE = [OFFLINE_URL]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("moodscaparr-static-") && key !== CACHE)
            .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  )
})

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok && response.type === "basic") {
    const cache = await caches.open(CACHE)
    await cache.put(request, response.clone())
  }
  return response
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith("/api/")) return          // network only
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offline = await caches.match(OFFLINE_URL)
        return offline ?? new Response("You are offline.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" },
        })
      })
    )
    return
  }
  if (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname === "/manifest.webmanifest") {
    event.respondWith(cacheFirst(request))
  }
})
```

**Important:** Do not `respondWith` for navigations after caching — only network + fallback. Do not cache the network response. That is the entire cross-account guarantee.

`[CITED: node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md:545-572]` (SW in `public/sw.js`); `[CITED: node_modules/next/dist/docs/01-app/02-guides/self-hosting.md:99]` (Next hashed assets are immutable → safe cache-first).

### Pattern 3: Idempotent POST with a nullable client mutation id

**What:** `MoodEntry.clientMutationId String?` + `@@unique([userId, clientMutationId])`. Pre-fetch with `findFirst` (not `findUnique`, which rejects `null` values), create, and on `P2002` fetch the row that won the race.
**When to use:** Any retried create where "at most one row" matters.

```prisma
model MoodEntry {
  // ...existing fields
  clientMutationId String?
  @@unique([userId, clientMutationId])
}
```

```ts
// app/api/mood-entries/route.ts (POST excerpt)
const mutationId = parsed.data.clientMutationId

if (mutationId) {
  const existing = await prisma.moodEntry.findFirst({
    where: { userId, clientMutationId: mutationId },
  })
  if (existing) {
    return NextResponse.json(
      { ...serializeMoodEntry(existing), newlyUnlocked: [], replayed: true },
      { status: 200 }
    )
  }
}

let entry
try {
  entry = await prisma.moodEntry.create({
    data: {
      ...moodEntryWriteData(parsed.data),
      userId,
      clientMutationId: mutationId ?? null,
    },
  })
} catch (error) {
  if (mutationId && isUniqueViolation(error)) {
    const existing = await prisma.moodEntry.findFirst({
      where: { userId, clientMutationId: mutationId },
    })
    if (existing) {
      return NextResponse.json(
        { ...serializeMoodEntry(existing), newlyUnlocked: [], replayed: true },
        { status: 200 }
      )
    }
  }
  throw error
}
```

`isUniqueViolation` should check the installed Prisma 7.8 error shape: `error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"` (the generated client's `PrismaClientKnownRequestError` exposes `code`; verified in `node_modules/@prisma/client-runtime-utils/dist/errors/PrismaClientKnownRequestError.d.ts`). The repo already uses `code === "P2002"` in `lib/auth.ts`.

**Contract:** first create `201`; replay `200` with the existing row. Both are `response.ok`, so `lib/api/mood-entries.ts` needs no branching. Achievements are only checked on the create path. `serializeMoodEntry` spreads the Prisma row, so either accept the extra `clientMutationId` in the JSON (harmless) or destructure it out in the route; do not add it to the public `MoodEntry` type unless the client needs it.

### Pattern 4: IndexedDB outbox, per user

**What:** One object store `outbox` with `keyPath: "id"` and index `userId`. Each item carries the paintable payload plus the client mutation id.
**When to use:** Small payloads but must survive reloads and not lose writes from two tabs. IndexedDB `add` is atomic; localStorage read-modify-write is not.

```ts
// lib/offline/types.ts
import type { CreateMoodEntryInput } from "@/types/mood"

export type OutboxStatus = "pending" | "syncing" | "conflict" | "auth" | "failed"

export interface OutboxItem {
  id: string                         // == clientMutationId
  userId: string
  payload: CreateMoodEntryInput & { clientMutationId: string }
  createdAt: string
  attempts: number
  status: OutboxStatus
  lastError?: string
  conflict?: { existingId?: string }
}
```

Replay rules:

| Result | Classification | UI |
|---|---|---|
| Network error / timeout / 5xx / 429 | `pending` (retry next trigger) | "Waiting to sync" |
| `401` / `403` | `auth` (stop sweep, keep item) | "Session expired — sign in to sync" |
| `400` validation | `conflict` | Conflict dialog (discard / review) |
| Identical payload already in fetched list | `conflict` (set `existingId`) | Replace / Keep / Discard |
| Success | delete item + invalidate React Query | pending count decrements |

Do not trust `navigator.onLine` alone; a request can fail while the browser thinks it is online. Enqueue on a thrown `TypeError` from `fetch` (and on `503` from the proxy) when a `userId` is available.

### Pattern 5: Reminder scheduler in the Next process

**What:** `instrumentation.ts` starts a guarded interval. Each tick scans opted-in profiles, checks the user's local hour against `reminderHour`, checks whether today already has an entry, claims `ReminderDelivery(userId, localDate)`, then sends.
**When to use:** Self-hosted Docker; not serverless.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { startReminderScheduler } = await import("./lib/reminders/scheduler")
  startReminderScheduler()
}
```

```ts
// lib/reminders/schedule.ts (pure)
export function localHourInTimeZone(date: Date, timeZone: string): number {
  return Number(new Intl.DateTimeFormat("en-US", {
    timeZone, hour: "2-digit", hourCycle: "h23",
  }).format(date))
}

export function isReminderDue(args: {
  now: Date; timeZone: string; reminderHour: number
}): boolean {
  const hour = localHourInTimeZone(args.now, args.timeZone)
  return hour >= args.reminderHour
}
```

Use `>=`, not `===`. On DST spring-forward, 02:00 may not exist; the 03:00 tick still fires. On fall-back, the same local hour repeats; the `(userId, localDate)` unique claim prevents a second send.

```ts
// lib/reminders/sweep.ts (shape)
export async function runReminderSweep({
  now = new Date(),
  db = prisma,
  send = sendReminderEmail,
}: SweepDeps = {}) {
  const profiles = await db.userProfile.findMany({
    where: { remindersEnabled: true },
    select: {
      id: true, timezone: true, reminderHour: true,
      user: { select: { email: true, name: true, banned: true } },
    },
  })
  for (const profile of profiles) {
    if (profile.user.banned || !isValidTimeZone(profile.timezone)) continue
    if (!isReminderDue({ now, timeZone: profile.timezone, reminderHour: profile.reminderHour })) continue
    const localDate = todayInTimeZone(profile.timezone, now)
    const hasEntry = await db.moodEntry.findFirst({
      where: { userId: profile.id, localDate }, select: { id: true },
    })
    if (hasEntry) continue
    try {
      await db.reminderDelivery.create({ data: { userId: profile.id, localDate } })
    } catch (error) {
      if (isUniqueViolation(error)) continue
      throw error
    }
    try {
      await send({ email: profile.user.email, name: profile.user.name, localDate })
    } catch (error) {
      await db.reminderDelivery.deleteMany({ where: { userId: profile.id, localDate } })
      console.error("Reminder delivery failed", { userId: profile.id, localDate, error })
    }
  }
}
```

`[CITED: node_modules/next/dist/docs/01-app/02-guides/instrumentation.md:20-45]` (root `instrumentation.ts`, `register` called once per server instance, use `NEXT_RUNTIME` to branch). Multi-container safety comes from the DB claim, not from an in-memory lock.

> **Reconciling the locked decision:** CONTEXT says "idempotent per UTC hour/day". The claim key here is the user-local `localDate`, which is the timezone/DST-aware interpretation of that requirement — a UTC date would send at the wrong local day near midnight. A tick can run more than once per hour; the claim makes only the first send win.

**Startup guards:** `startReminderScheduler()` should return early (with one `console.info`) if `REMINDER_SCHEDULER === "off"` or if `RESEND_API_KEY`/`EMAIL_FROM` are absent. Without that, a misconfigured deployment would claim a delivery, fail the send, delete the claim, and retry every 5 minutes forever. `[ASSUMED]` — this is an operational hardening choice, not a framework requirement.

### Pattern 6: Conflict resolution using existing APIs

No new endpoints are needed.

| Action | Operation | Effect |
|---|---|---|
| Replace | `PUT /api/mood-entries/{existingId}` with the queued payload | Overwrites the known duplicate, then deletes the queue item. |
| Keep | `POST /api/mood-entries` with a **new** `clientMutationId` | Phase 11 allows multiple same-day logs, so keeping both is valid. If you reuse the old id, the server may replay instead of create. |
| Discard | delete the IndexedDB item | No server call. |

Conflict detection compares normalized payloads (`localDate`, category, mood index, intensity, activities sorted, weather, sleep, reflections). Implement as a pure function and unit-test it.

**Validation-failure conflicts (no `existingId`):** keep the same three labels but map them honestly: Replace opens the wizard prefilled with the queued payload and deletes the queue item on successful save; Keep retries the unchanged payload; Discard deletes it. Do not offer a PUT for an item that never found its duplicate. This keeps PWA-04's three-action contract without inventing a field-level merge.

### Pattern 7: Additive install affordance

**What:** Capture `beforeinstallprompt` in a small client component; on iOS (where the event never fires) render a Share → Add to Home Screen guide. Hide everything when already standalone.
**When to use:** Always; the feature is additive.

```tsx
// components/pwa/install-prompt.tsx (shape)
"use client"
import { useEffect, useState } from "react"
import { authClient } from "@/lib/auth-client"

type BeforeInstallPromptEvent = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function InstallPrompt() {
  const { data: session } = authClient.useSession()
  const userId = session?.user.id
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(true)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    if (!userId) return
    setDismissed(localStorage.getItem(`pwa-install-dismissed:${userId}`) === "1")
  }, [userId])

  useEffect(() => {
    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent))
    setIsStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    )
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as BeforeInstallPromptEvent)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    return () => window.removeEventListener("beforeinstallprompt", onPrompt)
  }, [])

  if (!userId || dismissed || isStandalone) return null
  // Chromium: "Install app" button calling prompt.prompt() then prompt.userChoice.
  // iOS: static guide with the Share icon and "Add to Home Screen".
  // Both dismissals write `pwa-install-dismissed:<userId>`.
  return null
}
```

`[CITED: node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md:300-350,582-591]` — Next's example uses `useEffect` for iOS detection and warns `beforeinstallprompt` is not cross-browser/platform, so never make installability depend on it. Add `pwa-install-dismissed:` to `SCOPED_USER_DATA_PREFIXES` in `lib/session-cleanup.ts` so the next user does not inherit the dismissal.

### Anti-Patterns to Avoid

- **Caching navigations:** any `cache.put(request, response)` for `request.mode === "navigate"` is a cross-account leak waiting to happen.
- **Caching `/api/*`:** stale mood data could be shown to a different user.
- **`findUnique` with a nullable unique field:** Prisma rejects `null` in a unique criterion. Use `findFirst`.
- **Client-only idempotency:** an in-memory set or localStorage flag does not survive a new tab/reload and cannot enforce exactly-once.
- **`hour === reminderHour`:** misses DST-skipped hours.
- **Sending email before claiming:** two ticks/containers can double-send.
- **Registering the SW in dev:** HMR + stale caches makes dev indistinguishable from a cache bug.
- **Putting `offline.html` behind auth:** the offline fallback must be public.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| Exactly-once create | Client-side dedupe or "check then insert" without a constraint | Postgres unique `(userId, clientMutationId)` + catch `P2002` | Two concurrent retries both pass a pre-check; only the DB can arbitrate. |
| Timezone/DST math | Manual UTC offset arithmetic | Existing `todayInTimeZone` + `Intl.DateTimeFormat` `hourCycle: "h23"` | DST rules are political and change; Intl owns them. |
| UUIDs | Custom random strings | `crypto.randomUUID()` | Available in browsers and Node 20; already used in `hooks/use-mood-entry.ts`. |
| Email sending | New Resend client | Extend `lib/email.ts` `fetch("https://api.resend.com/emails")` pattern | Existing error handling and config validation. |
| E2E browser automation | Custom Puppeteer scripts | `@playwright/test` | Offline emulation, contexts, storage state, SW support. |
| HTTP session checks on replay | Redirect detection / HTML sniffing | `MoodApiError.status` from the existing fetch wrapper | Proxy returns JSON `401` for `/api/*` (verified `proxy.ts:39-49`). |

**Key insight:** The only component that must be authoritative is Postgres. Everything client-side is an optimization/UX layer.

## Common Pitfalls

### Pitfall 1: Proxy blocks the manifest and offline page
**What goes wrong:** `GET /manifest.webmanifest` or `/offline.html` returns a 307 to `/auth/login`; installability fails silently and the offline fallback caches a login page.
**Why it happens:** `proxy.ts` matcher excludes only `.js`, images, fonts, etc. `webmanifest` and `html` are not in the list, and Next docs confirm proxy runs on `public/` assets. `[CITED: node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md:73-75]`
**How to avoid:** Add exact exclusions: `manifest\.webmanifest`, `offline\.html`, and `sw\.js`.
**Warning signs:** Manifest request 307s; DevTools Application → Manifest shows "not detected".

### Pitfall 2: Standalone Docker image has no `public/`
**What goes wrong:** `/sw.js`, `/offline.html`, `/icons/*` are 404 in production; SW registration silently fails.
**Why it happens:** Next standalone output deliberately does not copy `public/` or `.next/static`; the Dockerfile copies `.next/static` but not `public/`. `[CITED: node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md:36]` Verified in `Dockerfile:41-47`.
**How to avoid:** Add `COPY --from=builder /app/public /app/public` in the runner stage. Also add `COPY instrumentation.ts ./` to the **builder** stage; it is currently not copied (verified `Dockerfile:23-29`).
**Warning signs:** Works in `next dev`/local, 404 in Docker.

### Pitfall 3: Caching authenticated HTML
**What goes wrong:** User A's dashboard is served to user B from the SW cache.
**Why it happens:** A naive "network-first then cache" SW caches every navigation response.
**How to avoid:** Never `cache.put` a navigation or API response; only cache `/_next/static/*` and `/icons/*`. Add a Playwright assertion that the cache contains no `text/html` entries.
**Warning signs:** Cross-user test shows stale data.

### Pitfall 4: Login cleanup wipes the queue after session expiry
**What goes wrong:** Session expires; replay marks items `auth`; user signs in again; the existing login handler calls `clearLegacyUserData()` and deletes the outbox before replay can run.
**Why it happens:** `clearLegacyUserData()` (`lib/session-cleanup.ts:51-55`) clears all scoped keys on every login to prevent cross-account leaks.
**How to avoid:** On every authenticated mount, `OfflineProvider` reads the session user id, deletes outbox items whose `userId` differs, and only then replays the current user's items. This covers password login, social login, and cookie-based user switches without changing the existing `clearLegacyUserData()` localStorage sweep. On sign-out, explicitly clear the current user's items. This satisfies both PWA-05 and "expired session replay is surfaced/retried, not silently dropped".
**Warning signs:** Expired-session test passes on the 401 assertion but the item disappears before retry.

### Pitfall 5: Double-send from multiple ticks/containers
**What goes wrong:** User gets two reminder emails.
**Why it happens:** Two ticks overlap, or a second container runs the scheduler.
**How to avoid:** `running` guard for overlap + `@@unique([userId, localDate])` claim before send. Delete the claim on send failure so the next tick retries.
**Warning signs:** Duplicate Resend logs for one user/day.

### Pitfall 6: DST equality bug
**What goes wrong:** A reminder set for 02:00 never sends on spring-forward day.
**Why it happens:** `localHour === 2` is skipped when 02:00 does not exist.
**How to avoid:** `localHour >= reminderHour`, plus the per-day claim. Test with `America/New_York` 2026-03-08 and 2026-11-01.
**Warning signs:** One missed send per year, hard to notice.

### Pitfall 7: Dev-mode service worker confusion
**What goes wrong:** Code changes do not appear; stale chunks are served.
**Why it happens:** SW registration in `next dev` caches dev assets and HMR state.
**How to avoid:** Register only when `process.env.NODE_ENV === "production"`; unregister/clear SW in dev if needed. Run Playwright against `npm run build && npm start`.
**Warning signs:** "Works after hard reload" in development.

### Pitfall 8: iOS limitations
**What goes wrong:** No install prompt, no Background Sync, queued data evicted.
**Why it happens:** Safari does not support `beforeinstallprompt`; iOS requires Share → Add to Home Screen; Background Sync is not available; script-writable storage may be evicted after periods of non-use. `[ASSUMED]` for the storage-eviction detail; verify against current WebKit docs before relying on it.
**How to avoid:** Ship the explicit iOS guide; replay on `online`/`visibilitychange`/manual; keep queue small; document that long-unopened installed apps may lose queued data (server data is unaffected).
**Warning signs:** iOS users report missing queued logs after weeks offline.

### Pitfall 9: `cache.addAll` aborts install on one 404
**What goes wrong:** SW never installs because one precache URL is wrong.
**Why it happens:** `addAll` is atomic.
**How to avoid:** Precache only `/offline.html`; let `/_next/static` populate at runtime.

### Pitfall 10: Build-hash precache lists
**What goes wrong:** A static list of `_next/static` files breaks on every deploy.
**Why it happens:** Next asset names contain content hashes.
**How to avoid:** Runtime cache-first for `/_next/static/*`; never enumerate hashed filenames.

## Runtime State Inventory

> Included because the schema and deployment image change; not a rename, but the rollout has persistent state.

| Category | Items Found | Action Required |
|---|---|---|
| Stored data | `MoodEntry` gains nullable `clientMutationId`; `UserProfile` gains `remindersEnabled`/`reminderHour`; new `ReminderDelivery` table. Existing rows have `NULL` mutation ids, so the unique index is valid in Postgres (NULLs are distinct). | `prisma db push` via existing `entrypoint.sh`; no backfill needed. |
| Live service config | Resend (`RESEND_API_KEY`, `EMAIL_FROM`) already used for password reset. Reminder scheduler depends on the same values. No new service. | Reuse env; no migration. |
| OS-registered state | None — no OS-level scheduler; the loop lives in the Node process. | None. |
| Secrets/env vars | No new secret name required. Optional `REMINDER_SCHEDULER=off` kill switch. | Add optional env documentation. |
| Build artifacts | Docker runner lacks `public/`; builder lacks `instrumentation.ts`. | Update `Dockerfile` as described in Pitfall 2. |
| Browser storage | New IndexedDB database `moodscaparr-offline` (store `outbox`) on user devices. | Cleared on logout/user switch; no server-side migration. |

## Code Examples

### 1. Metadata changes (`app/layout.tsx`)

```ts
export const metadata: Metadata = {
  title: "Moodscaparr",
  description: "Track your daily moods and discover patterns",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.svg",
    apple: "/icons/apple-touch-icon.png", // PNG required; current /app-icon.svg is ignored by iOS
  },
  appleWebApp: { capable: true, title: "Moodscaparr", statusBarStyle: "default" },
  // ...existing openGraph
}

export const viewport: Viewport = {
  themeColor: "#92400E",
}
```

`[CITED: node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/app-icons.md:22-60]` (apple-icon supports `.jpg/.jpeg/.png`, not SVG).

> If `app/manifest.ts` already injects `<link rel="manifest">`, the explicit `metadata.manifest` above produces the same URL a second time. Both are harmless, but during Wave verification check the rendered `<head>`; drop the explicit line if Next already emits it.

### 2. Proxy matcher update (`proxy.ts:82-86`)

```ts
export const config = {
  matcher: [
    "/((?!api/auth|auth(?:/|$)|api/health|manifest\\.webmanifest|offline\\.html|sw\\.js|_next/static|_next/image|favicon.ico|.*\\.(?:ico|png|jpg|jpeg|svg|gif|webp|css|js|mjs|map|txt|woff|woff2|ttf|otf)$).*)",
  ],
}
```

### 3. Service worker headers (`next.config.ts`)

```ts
async headers() {
  return [
    {
      source: "/(.*)",
      headers: [{ key: "Content-Security-Policy", value: csp }],
    },
    {
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Service-Worker-Allowed", value: "/" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
      ],
    },
  ]
}
```

`[CITED: node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md:604-660]`

### 4. Registration

```tsx
// components/pwa/register-service-worker.tsx
"use client"
import { useEffect } from "react"

export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return
    if (!("serviceWorker" in navigator)) return
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error) => console.error("Service worker registration failed", error))
  }, [])
  return null
}
```

Mount in `app/layout.tsx` (inside `Providers`) so it runs on authenticated and auth pages.

### 5. Outbox enqueue on network failure

```ts
// lib/api/mood-entries.ts (excerpt)
export async function createMoodEntryOrQueue(
  data: CreateMoodEntryInput,
  userId?: string
): Promise<CreateMoodEntryResponse> {
  const clientMutationId = data.clientMutationId ?? crypto.randomUUID()
  const payload = { ...data, clientMutationId }

  try {
    return await createMoodEntry(payload)
  } catch (error) {
    const isTransient =
      error instanceof TypeError ||
      (error instanceof MoodApiError && [502, 503, 504].includes(error.status))

    if (userId && isTransient) {
      await enqueueOutbox({
        id: clientMutationId,
        userId,
        payload,
        createdAt: new Date().toISOString(),
        attempts: 0,
        status: "pending",
      })
      return { ...syntheticQueuedEntry(payload, userId), newlyUnlocked: [], queued: true }
    }
    throw error
  }
}
```

`CreateMoodEntryResponse` gains `queued?: boolean`. QuickLog/Wizard show "Saved offline — will sync" and skip unlock toasts when `queued`.

**Wiring detail:** change the hook to `useCreateMoodEntry(userId?: string)` and call `createMoodEntryOrQueue(data, userId)` from `mutationFn`. Both call sites already load the profile: `QuickLog` and `WizardInner` use `useProfile()`, so pass `profile.data?.user.id` (the profile endpoint returns `{ user: { id }, profile }`, verified `app/api/user/profile/route.ts:24-30`). If the id is not loaded yet, do not queue — the request just fails normally.

### 6. Replay loop (shape)

```ts
// lib/offline/replay.ts
let inFlight = false

export async function replayOutbox(userId: string, onState?: () => void) {
  if (inFlight) return
  inFlight = true
  try {
    const items = (await listOutbox(userId))
      .filter((item) => item.status === "pending" || item.status === "auth")
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, 20) // keep under the 60/min rate limit

    const known = await fetchMoodEntries().catch(() => null)

    for (const item of items) {
      if (known) {
        const duplicate = known.find((entry) => isSameMoodPayload(entry, item.payload))
        if (duplicate) {
          await updateOutboxItem({ ...item, status: "conflict", conflict: { existingId: duplicate.id } })
          onState?.()
          continue
        }
      }
      try {
        await createMoodEntry(item.payload)
        await deleteOutboxItem(item.id)
      } catch (error) {
        if (error instanceof MoodApiError && error.status === 401) {
          await updateOutboxItem({ ...item, status: "auth" })
          break
        }
        if (error instanceof MoodApiError && error.status === 400) {
          await updateOutboxItem({ ...item, status: "conflict" })
        } else {
          await updateOutboxItem({ ...item, status: "pending", attempts: item.attempts + 1 })
        }
      }
      onState?.()
    }
    getQueryClient().invalidateQueries()
  } finally {
    inFlight = false
    onState?.()
  }
}
```

### 7. Reminder profile schema

```prisma
model UserProfile {
  // ...existing
  remindersEnabled Boolean @default(false)
  reminderHour    Int     @default(19) // 0-23 in the profile timezone
  reminderDeliveries ReminderDelivery[]
}

model ReminderDelivery {
  id        String   @id @default(cuid())
  userId    String
  localDate String
  sentAt    DateTime @default(now())
  user      user     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, localDate])
  @@index([userId])
}
```

Also add `reminderDeliveries ReminderDelivery[]` to `model user`.

Validate `reminderHour` with `z.number().int().min(0).max(23)` in `app/api/user/profile/route.ts` and expose it in `lib/api/profile.ts`. Settings UI reuses `useProfile()`/`useUpdateProfile()`.

### 8. Dockerfile changes

```dockerfile
# builder stage (after COPY proxy.ts ...)
COPY instrumentation.ts ./

# runner stage (after COPY .next/static)
COPY --from=builder /app/public /app/public
```

### 9. Playwright config (minimum viable)

```ts
// playwright.config.ts
import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,                      // shared DB
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: [
    // Chromium for service-worker + offline tests; add webkit later for iOS smoke only.
    { name: "chromium", use: { ...devices["Pixel 5"] } },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: "npm run build && npm run start -- -p 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!,
      BETTER_AUTH_URL: "http://127.0.0.1:3100",
      BETTER_AUTH_TRUSTED_ORIGINS: "http://127.0.0.1:3100",
    },
  },
})
```

Add `"test:e2e": "playwright test"` to `package.json`. Next's own guide recommends running Playwright against the production build. `[CITED: node_modules/next/dist/docs/01-app/02-guides/testing/playwright.md:134-144]`

## Validation Strategy

`workflow.nyquist_validation` is `false` in `.planning/config.json`, so the Nyquist template is omitted. The phase still requires PWA-07 tests.

### Unit / node:test (existing `npm test` → `tsx --test tests/*.test.ts`)

| File | Covers |
|---|---|
| `tests/reminder-schedule.test.ts` | `localHourInTimeZone` + `isReminderDue` with fixed `Date` values: normal day, DST spring-forward (02:00 skipped), DST fall-back (01:00 repeats), before/after reminder hour. |
| `tests/reminder-sweep.test.ts` | `runReminderSweep` with stub `db`/`send`: skip existing entry, skip already-claimed day, claim then send, delete claim on send failure, skip banned/invalid timezone. |
| `tests/offline-conflict.test.ts` | `isSameMoodPayload` normalization (activities order, null vs omitted, same-day different payload = no conflict). |
| `tests/session-cleanup.test.ts` (extend) | New scoped keys (`pwa-install-dismissed:<userId>`, `outbox:<userId>` if used) clear on user switch; static SW cache name is not user data. |

### Playwright (production build, Chromium + Pixel 5)

| Spec | Scenario | Assertions |
|---|---|---|
| `e2e/pwa-assets.spec.ts` | Unauthenticated `request.get("/manifest.webmanifest")` and `/offline.html` | 200; manifest JSON has `name`, `start_url`, 192+512+maskable icons; offline HTML is not a login page. |
| `e2e/offline-replay.spec.ts` | Login → wait for SW controller → `context.setOffline(true)` → Quick Log → `setOffline(false)` → wait for sync → reload | Exactly one server row (Prisma count), one history item, queue empty, no duplicate on second online transition. |
| `e2e/cross-user-isolation.spec.ts` | A queues offline, signs out, B signs in | A's outbox/caches cleared; B sees zero A entries; DB has zero entries for B; A's queued item was either synced before sign-out or discarded, never written under B. |
| `e2e/expired-session.spec.ts` | A queues offline → delete A's sessions via Prisma → online replay | API returns 401; UI shows "sign in to sync"; item retained; after re-login as A, replay creates exactly one row. |

**Test helpers:** create users via better-auth sign-up (`POST /api/auth/sign-up/email`, verified in `node_modules/better-auth/dist/api/index.d.mts:319`); use separate browser contexts for A/B; inspect DB with `PrismaClient` pointed at `TEST_DATABASE_URL`. Expire sessions with `prisma.session.deleteMany({ where: { userId } })`; better-auth has `cookieCache.enabled: false` (`lib/auth.ts`), so the next request hits the DB and returns 401.

**SW timing:** after login, wait for `navigator.serviceWorker.ready`, then reload once so the page is controlled (`clients.claim()` activates after the first navigation). Do not assert offline behaviour before `navigator.serviceWorker.controller` is non-null.

**Sampling:** run unit tests per task (`npm test`); run `npm run typecheck` before each wave; run `npm run test:e2e` before phase verification.

## Security Domain

`security_enforcement: true`, ASVS level 1.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard control |
|---|---|---|
| V2 Authentication | yes | better-auth; expired-session replay returns 401, surfaced not swallowed. |
| V3 Session Management | yes | Server-side `session.expiresAt` check in `lib/auth-actions.ts`; `cookieCache` disabled. |
| V4 Access Control | yes | Every replay query is scoped by `session.user.id`; outbox reads filter by `userId`; no cross-user cache keys. |
| V5 Input Validation | yes | zod validates `clientMutationId` (UUID), reminder hour, mood payloads; `readJson` guards malformed bodies. |
| V6 Cryptography | no (don't hand-roll) | UUID from `crypto.randomUUID`; no new crypto. |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard mitigation |
|---|---|---|
| Cross-account data via SW cache | Information disclosure | Never cache HTML/API; only `/_next/static/*` + `/icons/*`; test cache contents. |
| Duplicate writes from retries | Tampering | DB unique `(userId, clientMutationId)` + P2002 catch. |
| Using another user's mutation id | Spoofing / Info disclosure | `findFirst({ userId: session.user.id, clientMutationId })`; never look up by mutation id alone. |
| Queue leakage on shared device | Information disclosure | Clear outbox/caches on sign-out; selective clear on user switch. |
| Reminder email to banned/deleted user | DoS/Privacy | Skip `banned`, `onDelete: Cascade`, validate timezone. |
| Replay burst hitting rate limit | DoS | Cap sweep at 20 items; treat 429 as retryable. |
| Manifest/offline auth bypass scope creep | Tampering | Exclude exact paths only (`manifest.webmanifest`, `offline.html`, `sw.js`), not broad extensions. |

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|---|---|---|---|---|
| Node.js | Build/runtime | ✓ | 20/22 (Docker node:22-alpine) | — |
| Docker | Deployment/E2E against compose | ✓ | `/opt/homebrew/bin/docker` | Run `next dev` for unit work only |
| PostgreSQL | Schema/reminders/E2E DB inspection | ✓ (compose `db`, port 5434) | 16-alpine | — |
| `sips` (macOS) | Generate PNG icons from `public/app-icon.svg` | ✓ | system | Use any image tool; icon binaries are committed once |
| `@playwright/test` | PWA-07 | ✗ | — | `npm i -D @playwright/test` + `npx playwright install chromium` |
| Playwright browsers | E2E | ✗ until install | — | Chromium only for SW tests; add WebKit later |
| Resend | Reminder/password-reset email | configured via env (not verified in this session) | — | Scheduler logs and skips if config missing |
| GitHub Actions / CI | Automated test execution | ✗ no workflows exist | — | Run `npm run test:e2e` locally or in Docker; add CI later |

**Missing dependencies with no fallback:** none blocking.
**Missing dependencies with fallback:** Playwright (install dev dep + browser), CI (manual/local run), Resend (scheduler no-ops with a clear log if env absent).

## State of the Art

| Old approach | Current approach | When changed | Impact |
|---|---|---|---|
| `middleware.ts` | `proxy.ts` | Next 16 | Functionality same; file/export renamed. `[CITED: node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md:14-16]` |
| `next-pwa` / Workbox webpack plugin | Hand-written SW or Serwist | Next 16 / Turbopack | Serwist currently requires webpack; CONTEXT forbids the plugin. `[CITED: node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md:668]` |
| Manifest in `public/` only | `app/manifest.ts` metadata route | App Router | Typed, auto-linked, no manual `<link>`. |
| Client-side `beforeinstallprompt` only | Manifest + iOS explicit guide | iOS never supported the event | Additive affordance required. `[CITED: node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md:582-591]` |
| Background Sync as replay mechanism | `online` / `visibilitychange` / manual | Safari lacks Background Sync | Background Sync optional, never the only trigger. |

**Deprecated/outdated:**
- `next-pwa`: webpack-only, not compatible with the Turbopack config in `next.config.ts`.
- `apple-mobile-web-app-capable` alone: use manifest `display: standalone`; keep `appleWebApp` for iOS legacy.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|---|---|---|
| A1 | iOS/Safari may evict script-writable storage after periods of non-use, so queued offline logs are not guaranteed indefinitely. | Pitfall 8 | iOS users could lose queued logs after long offline periods; mitigation is replay-on-foreground and small queue, not a guarantee. |
| A2 | `beforeinstallprompt` may fire before a React `useEffect` listener attaches on first load. | Install prompt | Install button may not appear until a later navigation. Mitigation: mount the listener globally; verify in Chrome. |
| A3 | `app/manifest.ts` auto-links `<link rel="manifest">` in Next 16.2.10. | Pattern 1 | If not, set `metadata.manifest` explicitly; verify in build HTML. |
| A4 | Prisma `db push` accepts adding a nullable column + composite unique index on existing rows with all NULLs. | Schema | If it prompts for reset, run a manual `CREATE UNIQUE INDEX` migration instead. Postgres allows multiple NULLs, so data is safe. |
| A5 | Reminder scheduler should default to **off** (`remindersEnabled=false`) to avoid emailing existing users without consent. | Pattern 5 | Product decision; flip default if the user wants reminders on by default. |
| A6 | Conflict detection against the latest 50 entries (`GET /api/mood-entries` returns `take: 50`) is sufficient. | Pattern 6 | Older same-day duplicates may not be detected; acceptable for v1, or add a `localDate` filter to GET. |

## Open Questions

1. **Reminder opt-in default and hour**
   - What we know: schema defaults proposed `false` / 19:00.
   - What's unclear: whether existing users should be opted in.
   - Recommendation: default off, expose a Settings toggle; document in UI.

2. **Icon artwork**
   - What we know: `public/app-icon.svg` exists (green/amber/red gradient).
   - What's unclear: whether to recolor to the warm-journal palette.
   - Recommendation: ship the existing mark for v1 via `sips`; recolor is a design follow-up.

3. **CI runner**
   - What we know: no `.github/workflows`.
   - What's unclear: whether PWA-07 requires CI or just executable tests.
   - Recommendation: add `npm run test:e2e` and document the Docker command; add a workflow in a follow-up.

4. **Background Sync bonus**
   - What we know: not supported on Safari; CONTEXT says bonus only.
   - Recommendation: skip; `online`/`visibilitychange`/manual are sufficient and simpler.

## Sources

### Primary (HIGH confidence)

- `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md` — manifest, SW in `public/sw.js`, install prompt/iOS guide, SW security headers, Serwist/webpack note, offline support.
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/manifest.md` — static vs generated manifest, `MetadataRoute.Manifest`.
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/app-icons.md` — icon/apple-icon conventions and supported formats.
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md:73-75` — proxy runs on every request, including `public/`.
- `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md:14-16` — Next 16 middleware → proxy rename.
- `node_modules/next/dist/docs/01-app/02-guides/instrumentation.md:20-45` — root `instrumentation.ts`, `register`, `NEXT_RUNTIME`.
- `node_modules/next/dist/docs/01-app/02-guides/testing/playwright.md:134-144` — run against production build; CI install-deps.
- `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md:36` — standalone does not copy `public/` or `.next/static`.
- `node_modules/next/dist/docs/01-app/02-guides/self-hosting.md:99` — Next hashed static assets are immutable and cacheable.
- `node_modules/next/dist/build/webpack/loaders/metadata/discover.js:67-71` — manifest convention sets `metadata.manifest`.
- Repo code: `proxy.ts:82-86`, `Dockerfile:23-47`, `app/api/mood-entries/route.ts`, `lib/mood-validation.ts`, `lib/api/mood-entries.ts`, `hooks/use-mood-entry.ts`, `prisma/schema.prisma`, `lib/auth.ts`, `lib/auth-actions.ts`, `lib/session-cleanup.ts`, `lib/dates.ts`, `lib/email.ts`, `components/nav-user.tsx`.

### Secondary (MEDIUM confidence)

- npm registry: `@playwright/test@1.65.2`, `github.com/microsoft/playwright`, first published 2020-09-24 `[VERIFIED: npm registry]`.
- slopcheck: `@playwright/test` `[OK]` `[VERIFIED: slopcheck]`.
- Context7 Prisma docs — compound unique nullable behaviour (`whereUnique` cannot take `null`) `[CITED: prisma.io/docs/orm/reference/orm-client]`; verified installed error shape instead of relying on newer Prisma docs.

### Tertiary (LOW confidence)

- iOS storage eviction and Background Sync limitations `[ASSUMED]` — verify against current WebKit documentation before making a user-facing guarantee.
- `beforeinstallprompt` timing `[ASSUMED]` — verify in Chrome during implementation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions verified from `package.json`/`node_modules` and npm.
- Architecture: HIGH — constrained by CONTEXT and verified Next 16 docs; design follows existing repo patterns.
- Pitfalls: HIGH for proxy/Docker/idempotency/DST; MEDIUM for iOS behaviour.
- Playwright setup: HIGH for config shape (Next guide); MEDIUM for SW timing/flakiness until first run.

**Research date:** 2026-12-05
**Valid until:** 2027-01-04 for Next 16.2.x mechanics (30 days); re-check Playwright and iOS behaviour if implementation slips.

## RESEARCH COMPLETE
