# Phase 12: Installable PWA with safe offline logging - Pattern Map

**Mapped:** 2026-12-05
**Files analyzed:** 44 (new + modified)
**Analogs found:** 34 / 44

> **Project conventions that apply everywhere**
> - TypeScript, Next 16 App Router, React 19, Prisma 7, better-auth.
> - Path alias `@/` → repo root (`app/`, `lib/`, `components/`, `hooks/`, `types/`).
> - Server-only modules start with `import "server-only"` (`lib/email.ts:1`, `lib/achievements.ts:1`, `lib/auth-actions.ts:1`).
> - Code comments are sparse and explain "why", not "what".
> - Tests are `node:test` + `node:assert/strict` run by `tsx --test tests/*.test.ts` (`package.json:11`).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `app/manifest.ts` | config (metadata route) | transform | `app/layout.tsx` metadata block | partial |
| `public/sw.js` | worker | event-driven | — | none |
| `public/offline.html` | static asset | file-I/O | `public/app-icon.svg` (asset only) | partial |
| `public/icons/{icon-192,icon-512,maskable-512,apple-touch-icon}.png` | static asset | file-I/O | `public/app-icon.svg` | partial |
| `components/pwa/register-service-worker.tsx` | component | event-driven | `hooks/use-mobile.ts` + `components/theme-provider.tsx` | partial |
| `components/pwa/install-prompt.tsx` | component | request-response | `components/nav-user.tsx` + `components/wizard/wizard-provider.tsx` (scoped localStorage) | role-match |
| `components/offline/offline-provider.tsx` | provider | event-driven | `components/wizard/wizard-provider.tsx` | role-match |
| `components/offline/outbox-banner.tsx` | component | event-driven | `hooks/use-mobile.ts` + `components/ui/toast.tsx` | partial |
| `components/offline/conflict-dialog.tsx` | component | request-response | `components/calendar/day-entries-dialog.tsx` + `components/ui/dialog.tsx` | role-match |
| `components/settings/reminder-settings.tsx` | component | CRUD | `components/settings/profile-form.tsx` | exact |
| `components/settings/install-app.tsx` | component | request-response | `components/settings/data-export.tsx` | role-match |
| `lib/offline/types.ts` | model | transform | `types/mood.ts` | role-match |
| `lib/offline/db.ts` | utility | file-I/O | `lib/session-cleanup.ts` (browser storage guard) | partial |
| `lib/offline/conflict.ts` | utility | transform | `lib/stats.ts` | role-match |
| `lib/offline/replay.ts` | service | batch | `lib/api/mood-entries.ts` + `hooks/use-mood-entry.ts` | role-match |
| `lib/offline/store.ts` | store | event-driven | `hooks/use-mobile.ts` | exact |
| `lib/reminders/schedule.ts` | utility | transform | `lib/dates.ts` | exact |
| `lib/reminders/sweep.ts` | service | batch | `lib/achievements.ts` | role-match |
| `lib/reminders/scheduler.ts` | service | event-driven | `lib/prisma.ts` (global singleton guard) | partial |
| `instrumentation.ts` | config | event-driven | — | none |
| `playwright.config.ts` | config (test) | request-response | `next.config.ts` | partial |
| `e2e/pwa-assets.spec.ts` | test | request-response | `tests/*.test.ts` (style only) | partial |
| `e2e/offline-replay.spec.ts` | test | event-driven | — | none |
| `e2e/cross-user-isolation.spec.ts` | test | request-response | — | none |
| `e2e/expired-session.spec.ts` | test | request-response | — | none |
| `tests/reminder-schedule.test.ts` | test | transform | `tests/dates.test.ts` | exact |
| `tests/reminder-sweep.test.ts` | test | batch | `tests/stats.test.ts` | role-match |
| `tests/offline-conflict.test.ts` | test | transform | `tests/mood-validation.test.ts` | exact |
| `app/layout.tsx` | config (root layout) | transform | itself | modify |
| `components/app-layout-client.tsx` | layout component | request-response | itself | modify |
| `app/(app)/settings/page.tsx` | page | CRUD | itself | modify |
| `app/api/mood-entries/route.ts` | controller | CRUD | itself + `app/api/mood-entries/[id]/route.ts` | modify |
| `app/api/user/profile/route.ts` | controller | CRUD | itself | modify |
| `lib/mood-validation.ts` | validation | transform | itself | modify |
| `lib/api/mood-entries.ts` | client service | request-response | itself | modify |
| `lib/api/profile.ts` | client service | request-response | itself | modify |
| `hooks/use-mood-entry.ts` | hook | CRUD | itself | modify |
| `lib/session-cleanup.ts` | utility | transform | itself | modify |
| `lib/email.ts` | service | request-response | itself | modify |
| `prisma/schema.prisma` | model | CRUD | itself | modify |
| `proxy.ts` | config (proxy) | request-response | itself | modify |
| `next.config.ts` | config | transform | itself | modify |
| `Dockerfile` | config | file-I/O | itself | modify |
| `entrypoint.sh` | config | batch | itself | modify |
| `package.json` | config | — | itself | modify |
| `components/quick-log.tsx` | component | CRUD | itself | modify |
| `components/wizard/wizard-page.tsx` | component | CRUD | itself | modify |

---

## Pattern Assignments

### `app/api/mood-entries/route.ts` (controller, CRUD) — MODIFY

**Analog:** itself + `app/api/mood-entries/[id]/route.ts`

**Imports + auth + rate limit** (current `app/api/mood-entries/route.ts:1-43`):
```ts
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { checkAndUnlockAchievementsSafely } from "@/lib/achievements"
import { rateLimit } from "@/lib/rate-limit"
import {
  createMoodEntrySchema,
  moodEntryWriteData,
  serializeMoodEntry,
} from "@/lib/mood-validation"

const createLimiter = rateLimit({ interval: 60000, max: 60 })

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const userId = session.user.id
  const rate = await createLimiter.check(`mood:${userId}`)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests", retryIn: rate.resetIn },
      { status: 429 }
    )
  }
```

**Body parse + zod** (current lines 45-55):
```ts
let body: unknown
try {
  body = await request.json()
} catch {
  return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
}

const parsed = createMoodEntrySchema.safeParse(body)
if (!parsed.success) {
  return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
}
```

**Create** (current lines 57-72):
```ts
const entry = await prisma.moodEntry.create({
  data: { ...moodEntryWriteData(parsed.data), userId },
})
const newlyUnlocked = await checkAndUnlockAchievementsSafely(userId)
return NextResponse.json({ ...serializeMoodEntry(entry), newlyUnlocked }, { status: 201 })
```

**What to add:** before `create`, `findFirst({ where: { userId, clientMutationId } })` and return `200` with `replayed: true`; wrap `create` in try/catch and on `P2002` re-`findFirst` and return the existing row. The repository already uses the `code === "P2002"` convention in `lib/auth.ts` (per research); keep the same `Prisma.PrismaClientKnownRequestError` check. No new endpoint is required. Achievements stay on the create path only.

**Reference for transaction + ownership checks:** `app/api/mood-entries/[id]/route.ts:49-71` (`pg_advisory_xact_lock`, `findUnique`, ownership check). Do **not** copy the raw SQL lock; the composite unique handles create idempotency.

---

### `app/api/user/profile/route.ts` (controller, CRUD) — MODIFY

**Analog:** itself.

**readJson + zod schema** (current lines 9-14 and 40-46):
```ts
const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  country: z.string().max(100).optional(),
  timezone: z.string().max(64).refine(isValidTimeZone, "Invalid IANA timezone").optional(),
  streakGoal: z.number().int().min(1).max(365).optional(),
})

const body = await readJson(request)
if (!body.ok) return body.response

const parsed = updateSchema.safeParse(body.data)
if (!parsed.success) {
  return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
}
```
Add `remindersEnabled: z.boolean().optional()` and `reminderHour: z.number().int().min(0).max(23).optional()` to `updateSchema`. GET (lines 16-32) returns `{ user, profile }` and will automatically include the new profile columns.

---

### `lib/mood-validation.ts` (validation, transform) — MODIFY

**Analog:** itself. Add `clientMutationId` next to the existing fields on `createMoodEntryBaseSchema` (`lib/mood-validation.ts:65-80`):
```ts
const clientMutationIdSchema = z.string().uuid().nullable().optional()

export const createMoodEntryBaseSchema = z.object({
  ...moodFields,
  localDate: localDateSchema,
  clientMutationId: clientMutationIdSchema,
  // ...existing optional context fields
})
```
`moodEntryWriteData` (lines 133-151) should **not** add `clientMutationId` to the DB write data unless the route passes it explicitly; the route uses `parsed.data.clientMutationId` separately. Keep `updateMoodEntrySchema` (lines 82-86) unchanged so PUT does not accept a mutation id. This keeps validation in one place and the existing `tests/mood-validation.test.ts:22-47` style works for new assertions.

---

### `lib/api/mood-entries.ts` (client service, request-response) — MODIFY

**Analog:** itself.

**Error class + response wrapper** (current lines 3-21):
```ts
export class MoodApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = "MoodApiError"
    this.status = status
  }
}

async function responseError(response: Response, fallback: string): Promise<MoodApiError> {
  const body = await response.json().catch(() => null)
  const message = typeof body?.error === "string"
    ? body.error
    : body?.error ? JSON.stringify(body.error) : fallback
  return new MoodApiError(message, response.status)
}
```

**Create** (current lines 37-52):
```ts
export interface CreateMoodEntryResponse extends MoodEntry {
  newlyUnlocked?: Array<{ badgeId: string; progress: number; isNewlyUnlocked?: boolean }>
}

export async function createMoodEntry(data: CreateMoodEntryInput): Promise<CreateMoodEntryResponse> {
  const response = await fetch("/api/mood-entries", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await responseError(response, "Failed to create entry")
  return response.json()
}
```
Add `queued?: boolean` to the response type and a `createMoodEntryOrQueue(data, userId?)` wrapper: generate `crypto.randomUUID()` when no `clientMutationId`, call `createMoodEntry`, and on `TypeError` or `MoodApiError` status `502/503/504` enqueue via `lib/offline/db.ts` and return a synthetic queued response. Keep `MoodApiError` as the classification source for replay (`lib/offline/replay.ts`).

---

### `hooks/use-mood-entry.ts` (hook, CRUD) — MODIFY

**Analog:** itself.

**Mutation construction** (current lines 40-78):
```ts
export function useCreateMoodEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createMoodEntry,
    onMutate: async (newEntry) => {
      await queryClient.cancelQueries({ queryKey: moodKeys.all })
      const previous = queryClient.getQueryData<MoodEntry[]>(moodKeys.all)
      // ...optimistic entry
      return { previous }
    },
    onError: (_error, _newEntry, context) => {
      if (context?.previous) queryClient.setQueryData(moodKeys.all, context.previous)
    },
    onSettled: () => invalidateDateDependentQueries(queryClient),
  })
}
```
Change to `useCreateMoodEntry(userId?: string)` and `mutationFn: (data) => createMoodEntryOrQueue(data, userId)`. Keep the optimistic update and `invalidateDateDependentQueries` (lines 29-34) exactly. Callers already have the id from `useProfile()` (`profile.data?.user.id`).

---

### `lib/session-cleanup.ts` (utility, transform) — MODIFY

**Analog:** itself. This is the **only** place scoped browser keys are enumerated.

**Scoped key registry** (current lines 3-22):
```ts
const LEGACY_USER_DATA_KEYS = new Set([
  "mood-draft",
  "moodscaparr-feedback-history",
  "moodscaparr-feedback-draft",
])

const SCOPED_USER_DATA_PREFIXES = [
  "mood-draft:",
  "moodscaparr-feedback-history:",
  "moodscaparr-feedback-draft:",
  "feedback:",
]

export function shouldClearUserDataKey(key: string, userId?: string): boolean {
  if (LEGACY_USER_DATA_KEYS.has(key)) return true
  if (userId) {
    return SCOPED_USER_DATA_PREFIXES.some((prefix) => key === `${prefix}${userId}`)
  }
  return SCOPED_USER_DATA_PREFIXES.some((prefix) => key.startsWith(prefix))
}
```
Add `"pwa-install-dismissed:"` (and `"outbox:"` if a localStorage fallback is ever used) to `SCOPED_USER_DATA_PREFIXES`. Keep `clearUserScopedData` (lines 40-49) doing React Query `clear()` + storage sweep. Add IndexedDB outbox deletion + non-static SW cache deletion here (or call a helper from `lib/offline/db.ts`) so `nav-user.tsx:55,65` and `delete-account.tsx:112` get cleanup for free. The existing SSR guard (`typeof window === "undefined"`) must stay.

**Call sites** (unchanged): `components/nav-user.tsx:55,65` on sign-out (including ambiguous failure), `components/settings/delete-account.tsx:112` after confirmed deletion.

---

### `lib/email.ts` (service, request-response) — MODIFY

**Analog:** itself.

**Refactor shape** (current lines 17-28, 43-91):
```ts
import "server-only"

function getConfiguration(): { apiKey: string; from: string } {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.EMAIL_FROM?.trim()
  if (!apiKey || !from) {
    throw new Error("Password reset email is not configured. ...")
  }
  return { apiKey, from }
}

function escapeHtml(value: string): string { /* ... */ }

export async function sendPasswordResetEmail({ email, name, resetUrl }: PasswordResetEmail): Promise<void> {
  const { apiKey, from } = getConfiguration()
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [email], subject: "...", html: `...`, text: `...` }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new PasswordResetDeliveryError(response.status)
}
```
Add `sendReminderEmail({ email, name, localDate })` reusing `getConfiguration`, `escapeHtml`, `fetch("https://api.resend.com/emails")`, and `AbortSignal.timeout(10_000)`. Do not add a new Resend client. Keep the configuration error message generic enough for both flows, or add a reminder-specific assertion used by the scheduler startup guard.

---

### `prisma/schema.prisma` (model, CRUD) — MODIFY

**Analog:** itself.

**`MoodEntry`** (current lines 80-106):
```prisma
model MoodEntry {
  id           String       @id @default(cuid())
  userId       String
  category     MoodCategory
  moodIndex    Int
  intensity    Int
  date         DateTime
  localDate    String?
  // ...context fields
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt

  user user @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, date])
  @@index([userId, localDate])
  @@index([userId, category])
}
```
Add `clientMutationId String?` and `@@unique([userId, clientMutationId])`.

**`UserProfile`** (current lines 108-117):
```prisma
model UserProfile {
  id                 String  @id
  name               String?
  country            String?
  timezone           String  @default("UTC")
  streakGoal         Int     @default(7)
  onboardingComplete Boolean @default(false)

  user user @relation(fields: [id], references: [id], onDelete: Cascade)
}
```
Add `remindersEnabled Boolean @default(false)`, `reminderHour Int @default(19)`, `reminderDeliveries ReminderDelivery[]`.

Add `ReminderDelivery` model (`id`, `userId`, `localDate String`, `sentAt`, `user` relation with `onDelete: Cascade`, `@@unique([userId, localDate])`, `@@index([userId])`) and `reminderDeliveries ReminderDelivery[]` to `model user` (existing relations at lines 23-27). Deploy is `prisma db push` from `entrypoint.sh:8`; nullable + all-NULL unique index is valid in Postgres.

---

### `lib/reminders/schedule.ts` (utility, transform) — NEW

**Analog:** `lib/dates.ts`.

**Timezone validation** (`lib/dates.ts:27-38`):
```ts
export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return false
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date(0))
    return true
  } catch {
    return false
  }
}
```

**Local-date resolution** (`lib/dates.ts:40-64`):
```ts
function datePartsInTimeZone(date: Date, timeZone: string) { /* formatToParts year/month/day */ }

export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  if (!isValidTimeZone(timeZone)) throw new RangeError(`Invalid IANA timezone: ${timeZone}`)
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new RangeError("Invalid current date")
  return datePartsInTimeZone(now, timeZone)
}
```
`localHourInTimeZone` should follow the same `Intl.DateTimeFormat` pattern with `hour: "2-digit", hourCycle: "h23"`. `isReminderDue` uses `hour >= reminderHour` (never `===`). Reuse `todayInTimeZone` and `isValidTimeZone`; do not reimplement date math.

---

### `lib/reminders/sweep.ts` (service, batch) — NEW

**Analog:** `lib/achievements.ts` (server-only batch job with Prisma, per-item loop, cascade-safe relations).

**Server-only + injectable-deps shape** (pattern from `lib/achievements.ts:1-3,36-54`):
```ts
import "server-only"
import { prisma } from "@/lib/prisma"
import { isReminderDue, todayInTimeZone } from "./schedule"
import { sendReminderEmail } from "@/lib/email"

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
  // for each: skip banned/invalid tz, isReminderDue, has-entry check,
  // create ReminderDelivery claim, send, delete claim on failure
}
```
Keep the dependency-injection destructuring so `tests/reminder-sweep.test.ts` can pass stub `db`/`send` (same testability style as `tests/stats.test.ts`, which calls pure `computeStreak` with fixed inputs). Catch `P2002` on the claim and `continue`; delete the claim if `send` throws (mirrors the research shape and keeps retries safe).

---

### `lib/reminders/scheduler.ts` (service, event-driven) — NEW

**Analog:** `lib/prisma.ts` global-singleton guard.

**Singleton guard** (`lib/prisma.ts:15-19`):
```ts
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }
export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter })
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
```
Apply the same `globalThis` key idea:
```ts
const globalForScheduler = globalThis as unknown as { reminderSchedulerStarted?: boolean }

export function startReminderScheduler() {
  if (globalForScheduler.reminderSchedulerStarted) return
  if (process.env.REMINDER_SCHEDULER === "off") return
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    console.info("Reminder scheduler disabled: email not configured")
    return
  }
  globalForScheduler.reminderSchedulerStarted = true
  let running = false
  setInterval(() => {
    if (running) return
    running = true
    void runReminderSweep().finally(() => { running = false })
  }, 5 * 60 * 1000)
}
```
No `setInterval` analog exists in the repo; the `globalThis` singleton is the convention to follow.

---

### `instrumentation.ts` (config, event-driven) — NEW

**No direct analog.** Follow the Next 16 instrumentation convention from RESEARCH (root file, `register()` called once per server instance, branch on `NEXT_RUNTIME`):
```ts
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { startReminderScheduler } = await import("./lib/reminders/scheduler")
  startReminderScheduler()
}
```
Must be copied into the Docker **builder** stage (`Dockerfile:29` currently omits it).

---

### `components/settings/reminder-settings.tsx` (component, CRUD) — NEW

**Analog:** `components/settings/profile-form.tsx` (closest exact match: settings form using `useProfile()` + `useUpdateProfile()` + `Card`).

**Imports + hook usage** (`components/settings/profile-form.tsx:1-14,52-56`):
```tsx
"use client"

import { useForm, useWatch, type FieldErrors } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useProfile, useUpdateProfile } from "@/hooks/use-profile"
import { isValidTimeZone } from "@/lib/dates"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toaster"

export function ProfileForm() {
  const { data, isLoading, isError, refetch, isFetching } = useProfile()
  const updateProfile = useUpdateProfile()
  const { addToast } = useToast()
```

**Card shell** (from `components/settings/data-export.tsx:38-56`):
```tsx
<Card>
  <CardHeader>
    <CardTitle>Reminders</CardTitle>
    <CardDescription>Reminder emails use your profile timezone.</CardDescription>
  </CardHeader>
  <CardContent className="space-y-3">
    <Button type="button" onClick={handleSave} disabled={updateProfile.isPending}>
      {updateProfile.isPending ? "Saving..." : "Save Reminders"}
    </Button>
  </CardContent>
</Card>
```
There is **no `Switch`/`Checkbox` UI primitive** in `components/ui/`. Use the existing `Button` toggle semantics (e.g. two-state button with `aria-pressed`) or a `Select` for the hour, rather than adding a new Base UI component. Validate with a small zod schema including `reminderHour: z.number().int().min(0).max(23)`; send via `useUpdateProfile` after extending `UpdateProfileInput`.

---

### `components/settings/install-app.tsx` (component, request-response) — NEW

**Analog:** `components/settings/data-export.tsx` (client action card in Settings).

**Shape** (`data-export.tsx:10-56`):
```tsx
"use client"

import { useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toaster"

export function DataExport() {
  const exportingRef = useRef(false)
  const { addToast } = useToast()
  // async handler with in-flight guard + toast
  return (
    <Card>
      <CardHeader>
        <CardTitle>Export Data</CardTitle>
        <CardDescription>...</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">...</CardContent>
    </Card>
  )
}
```
`InstallApp` renders the same Card with install state from `InstallPrompt` (or shared hook) and an iOS Share → Add to Home Screen guide. No new fetch needed.

---

### `components/pwa/install-prompt.tsx` (component, request-response) — NEW

**Analog:** `components/nav-user.tsx` for session + `components/wizard/wizard-provider.tsx` for scoped localStorage.

**Session** (`components/nav-user.tsx:26-36`):
```tsx
"use client"

import { authClient } from "@/lib/auth-client"

const { data: session, isPending } = authClient.useSession()
if (isPending || !session?.user) return null
const user = session.user
```

**Scoped key + guarded storage** (`components/wizard/wizard-provider.tsx:112-114,160-166`):
```tsx
export function moodDraftKey(userId: string): string {
  return `${LEGACY_DRAFT_KEY}:${userId}`
}

const clearDraft = useCallback(() => {
  if (!userId) return
  try {
    localStorage.removeItem(moodDraftKey(userId))
    localStorage.removeItem(LEGACY_DRAFT_KEY)
  } catch {}
}, [userId])
```
Use the same `pwa-install-dismissed:${userId}` key form and `try/catch` around storage. Capture `beforeinstallprompt` with `useEffect` + cleanup (pattern from `wizard-provider.tsx:168-197`), detect iOS via `navigator.userAgent`, and hide when `matchMedia("(display-mode: standalone)")` matches. Do not make installability depend on the event (iOS never fires it).

---

### `components/pwa/register-service-worker.tsx` (component, event-driven) — NEW

**Analog:** `components/theme-provider.tsx` (thin client wrapper) + `hooks/use-mobile.ts` (browser API guarded effect).

```tsx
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
Mount in `app/layout.tsx` inside `<Providers>` (next to `FABButton` at line 64) so it runs on auth and app pages.

---

### `components/offline/offline-provider.tsx` (provider, event-driven) — NEW

**Analog:** `components/wizard/wizard-provider.tsx` (client context + session-driven hydration + cleanup effect).

**Context + session pattern** (`wizard-provider.tsx:99-140`):
```tsx
"use client"

import { createContext, useContext, useState, useCallback, useEffect } from "react"
import { authClient } from "@/lib/auth-client"

const WizardContext = createContext<WizardContextType | null>(null)

export function WizardProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = authClient.useSession()
  const userId = session?.user.id
  // ...state keyed by userId
}

export function useWizard() {
  const context = useContext(WizardContext)
  if (!context) throw new Error("useWizard must be inside WizardProvider")
  return context
}
```
`OfflineProvider` should:
- read `userId` from `authClient.useSession()`;
- on mount/user change, delete outbox items whose `userId !== current`, then `replayOutbox(userId)`;
- subscribe to `online`, `visibilitychange`, `focus` and call replay (cleanup in effect return);
- expose `{ pendingCount, status, retry }` for `OutboxBanner`/`ConflictDialog`.
Guard all browser APIs with `typeof window === "undefined"`.

---

### `components/offline/outbox-banner.tsx` (component, event-driven) — NEW

**Analog:** store subscription from `hooks/use-mobile.ts` + presentation from `components/ui/toast.tsx`.

**Store hook pattern** (`hooks/use-mobile.ts:6-22`):
```ts
function subscribe(onStoreChange: () => void) {
  const mediaQuery = window.matchMedia(MOBILE_QUERY)
  mediaQuery.addEventListener("change", onStoreChange)
  return () => mediaQuery.removeEventListener("change", onStoreChange)
}
function getSnapshot() { return window.matchMedia(MOBILE_QUERY).matches }
function getServerSnapshot() { return false }
export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
```
`lib/offline/store.ts` should expose the same `subscribe/getSnapshot/getServerSnapshot` triple backed by the outbox. Banner renders `role="status"` for queue state and `role="alert"` for auth/conflict (matching `toast.tsx:24` `role={variant === "error" ? "alert" : "status"}`). Place it in `app-layout-client.tsx` above `<main>` or fixed under the mobile header.

---

### `components/offline/conflict-dialog.tsx` (component, request-response) — NEW

**Analog:** `components/ui/dialog.tsx` primitives + `components/calendar/day-entries-dialog.tsx` (dialog with content/actions).

**Dialog shell** (`components/ui/dialog.tsx:10-81,93-119`):
```tsx
"use client"

import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

<Dialog open={open} onOpenChange={onOpenChange}>
  <DialogContent showCloseButton={false}>
    <DialogHeader>
      <DialogTitle>Resolve queued log</DialogTitle>
      <DialogDescription>...</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <Button variant="outline">Discard</Button>
      <Button variant="outline">Keep both</Button>
      <Button>Replace existing</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```
Actions per RESEARCH: Replace → `updateMoodEntry(existingId, payload)`; Keep → `createMoodEntry({ ...payload, clientMutationId: crypto.randomUUID() })`; Discard → delete outbox item. For validation-failure conflicts (no `existingId`), Replace opens the wizard prefilled instead of a PUT.

---

### `lib/offline/db.ts` (utility, file-I/O) — NEW

**Analog:** `lib/session-cleanup.ts` for the browser-only guard.

```ts
function clearStoredUserData(userId?: string): void {
  if (typeof window === "undefined") return
  for (const storageName of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = window[storageName]
      const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
      for (const key of keys) {
        if (key && shouldClearUserDataKey(key, userId)) storage.removeItem(key)
      }
    } catch {
      // Storage can be unavailable in private/restricted browser contexts.
    }
  }
}
```
Follow the same defensive posture: `openOfflineDb()` returns `Promise<IDBDatabase>`, opens `moodscaparr-offline`, creates `outbox` store with `keyPath: "id"` + `userId` index in `onupgradeneeded`, and every CRUD helper rejects/handles unavailable IndexedDB. No `idb` dependency (one store only). Key by `userId` via the index.

---

### `lib/offline/types.ts` (model, transform) — NEW

**Analog:** `types/mood.ts` (plain exported interfaces + union types).

```ts
// types/mood.ts:29,55-70
export type MoodCategory = keyof typeof MOODS

export interface CreateMoodEntryInput {
  category: MoodCategory
  moodIndex: number
  intensity: number
  localDate: string
  activities?: string[]
  // ...
}
```
Define `OutboxStatus`, `OutboxItem` (`id` == `clientMutationId`, `userId`, `payload: CreateMoodEntryInput & { clientMutationId: string }`, `createdAt`, `attempts`, `status`, `lastError?`, `conflict?`). Import `CreateMoodEntryInput` from `@/types/mood`; do not redefine mood fields.

---

### `lib/offline/conflict.ts` (utility, transform) — NEW

**Analog:** `lib/stats.ts` (pure, dependency-free, unit-tested normalization/computation).

`isSameMoodPayload(entry, payload)` normalizes: `localDate`, `category`, `moodIndex`, `intensity`, `activities` sorted, `weather`, `sleepHours`, `sleepQuality`, `energyLevel`, `stressLevel`, `reflection1..4` (treat `null` and `undefined` as equal). Export the pure function so `tests/offline-conflict.test.ts` imports it directly, exactly like `tests/stats.test.ts:3` imports `computeStreak`.

---

### `lib/offline/replay.ts` (service, batch) — NEW

**Analog:** `lib/api/mood-entries.ts` (classification via `MoodApiError.status`) + `hooks/use-mood-entry.ts` query invalidation.

**Classification** (`lib/api/mood-entries.ts:3-11,41-52`):
```ts
export class MoodApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message); this.name = "MoodApiError"; this.status = status
  }
}

export async function createMoodEntry(data: CreateMoodEntryInput): Promise<CreateMoodEntryResponse> {
  const response = await fetch("/api/mood-entries", { method: "POST", /* ... */ })
  if (!response.ok) throw await responseError(response, "Failed to create entry")
  return response.json()
}
```

**Invalidation** (`hooks/use-mood-entry.ts:20-34`):
```ts
const dateDependentQueries = [["history"], ["stats"], ["streak"], ["analytics"], ["calendar"], ["achievements"]] as const

function invalidateDateDependentQueries(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: moodKeys.all }),
    ...dateDependentQueries.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  ])
}
```
For non-hook replay, use `getQueryClient()` (`lib/query-client.ts:25-31`) and invalidate the same keys. Classify: network/5xx/429 → `pending`; `401/403` → `auth` and stop; `400` or duplicate payload → `conflict`; success → delete item. Keep the module-level `inFlight` guard.

---

### `lib/offline/store.ts` (store, event-driven) — NEW

**Analog:** `hooks/use-mobile.ts` — **exact** pattern (`useSyncExternalStore`).
```ts
import * as React from "react"

function subscribe(onStoreChange: () => void) { /* attach listeners */ }
function getSnapshot() { /* return stable snapshot */ }
function getServerSnapshot() { return EMPTY_STATE }
export function useOutboxState() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
```
Keep a module-level listener set + cached snapshot object to avoid identity churn. Mutations call `emit()` after IndexedDB writes.

---

### `app/layout.tsx` (config, transform) — MODIFY

**Analog:** itself (metadata at lines 26-39, providers at 59-68).

Current metadata:
```ts
export const metadata: Metadata = {
  title: "Moodscaparr",
  description: "Track your daily moods and discover patterns",
  icons: { icon: "/favicon.svg", apple: "/app-icon.svg" },
  openGraph: { /* ... */ },
}
```
Change `apple` to `/icons/apple-touch-icon.png` (iOS ignores SVG), add `manifest: "/manifest.webmanifest"`, `appleWebApp: { capable: true, title: "Moodscaparr", statusBarStyle: "default" }`, and export `viewport: Viewport = { themeColor: "#92400E" }`. Mount `<RegisterServiceWorker />` inside `<Providers>` beside `<FABButton />` (line 64). If `app/manifest.ts` auto-emits the link, drop the explicit `metadata.manifest` after verifying the built `<head>`.

---

### `components/app-layout-client.tsx` (layout component, request-response) — MODIFY

**Analog:** itself. Add `<OfflineProvider>` wrapping the fragment and render `<OutboxBanner />`/`<ConflictDialog />`/`<InstallPrompt />`. Keep the existing `AppSidebar`, mobile header, `<main id="main">`, and `MobileBottomNav` structure (lines 17-40). Do not move `OfflineProvider` into `app/layout.tsx` — it needs the authenticated session; mounting it here keeps auth pages free of replay logic.

---

### `app/(app)/settings/page.tsx` (page, CRUD) — MODIFY

**Analog:** itself. Add two children to `PageShell` (lines 21-73), matching the existing card order:
```tsx
<ProfileForm />
<AchievementSummary />
<ReminderSettings />
<InstallApp />
<DataExport />
<DataImport />
```
Keep the `ErrorBoundary` wrapper (lines 77-82). Page is already `"use client"`.

---

### `components/quick-log.tsx` / `components/wizard/wizard-page.tsx` (components, CRUD) — MODIFY

**Analog:** themselves.

**QuickLog** (`components/quick-log.tsx:29-36,60-73`):
```tsx
const createMutation = useCreateMoodEntry()
const profile = useProfile()
// ...
const result = await createMutation.mutateAsync(parsed.data)
setSelectedCategory(null)
if (result.newlyUnlocked?.length) {
  showUnlocks(result.newlyUnlocked.map((unlock) => unlock.badgeId))
}
```
Change to `useCreateMoodEntry(profile.data?.user.id)`; when `result.queued` show "Saved offline — will sync" and skip unlock toasts. Keep the existing `pendingRef` in-flight guard.

**WizardPage** (`components/wizard/wizard-page.tsx:28,51-55,118-140`):
```tsx
const createMutation = useCreateMoodEntry()
// ...
const result = await createMutation.mutateAsync(parsed.data)
if (result.newlyUnlocked?.length) { showUnlocks(...) }
```
Same change: pass `profile.data?.user.id`, branch on `queued`, do not navigate to `/dashboard` with a false success toast if queued — or navigate with the offline banner explaining sync. Disable edit/delete affordances while offline (`navigator.onLine` is a hint only; rely on the outbox context status).

---

### `proxy.ts` (proxy, request-response) — MODIFY

**Analog:** itself. Current matcher (`proxy.ts:82-86`):
```ts
export const config = {
  matcher: [
    "/((?!api/auth|auth(?:/|$)|api/health|_next/static|_next/image|favicon.ico|.*\\.(?:ico|png|jpg|jpeg|svg|gif|webp|css|js|mjs|map|txt|woff|woff2|ttf|otf)$).*)",
  ],
}
```
Add **exact** exclusions only: `manifest\\.webmanifest`, `offline\\.html`, `sw\\.js`. Do not add broad `.*\\.html` or `.*\\.js` — those would bypass auth for app routes.

---

### `next.config.ts` (config, transform) — MODIFY

**Analog:** itself. Current headers block (`next.config.ts:21-30`):
```ts
async headers() {
  return [
    {
      source: "/(.*)",
      headers: [{ key: "Content-Security-Policy", value: csp }],
    },
  ]
}
```
Add a second rule for `/sw.js`:
```ts
{
  source: "/sw.js",
  headers: [
    { key: "Content-Type", value: "application/javascript; charset=utf-8" },
    { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
    { key: "Service-Worker-Allowed", value: "/" },
    { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
  ],
}
```
Keep `output: "standalone"` and `turbopack.root` unchanged.

---

### `Dockerfile` (config, file-I/O) — MODIFY

**Analog:** itself.

**Builder** (lines 21-29) currently copies `app/ components/ hooks/ lib/ public/ prisma/ types/` and configs, **not** `instrumentation.ts`:
```dockerfile
COPY prisma.config.ts next.config.ts postcss.config.mjs tsconfig.json proxy.ts ./
```
Add `COPY instrumentation.ts ./`.

**Runner** (lines 41-47) copies `.next/standalone`, `.next/static`, `prisma`, Prisma modules, `prisma.config.ts` — **not** `public/`:
```dockerfile
COPY --from=builder /app/.next/standalone /app
COPY --from=builder /app/.next/static /app/.next/static
```
Add `COPY --from=builder /app/public /app/public`. Keep `entrypoint.sh` copy/chmod and the `USER node`/healthcheck block unchanged.

---

### `entrypoint.sh` (config, batch) — MODIFY (only if needed)

**Analog:** itself.
```sh
if ! npx prisma db push; then
  echo "Migration failed" >&2
  exit 1
fi
echo "Removing legacy one-entry-per-day index (duplicates now allowed)..."
if ! npx prisma db execute --file prisma/sql/moodentry-localdate-index-remove.sql; then
  echo "Legacy index drop failed. ..." >&2
  exit 1
fi
```
`db push` will create `clientMutationId` + the composite unique and the `ReminderDelivery` table/columns. No new SQL script is required for v1; keep the legacy index drop. If `db push` prompts on a real deployment (unlikely with nullable columns), add a `prisma/sql/` migration and run it with `prisma db execute` in the same guarded style.

---

### `package.json` (config) — MODIFY

**Analog:** itself.
```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint",
  "typecheck": "tsc --noEmit",
  "test": "tsx --test tests/*.test.ts"
}
```
Add `"test:e2e": "playwright test"` and `"@playwright/test": "^1.65.2"` under `devDependencies` (line 36+). No production dependency is added this phase.

---

### `app/manifest.ts` (config, transform) — NEW

**No manifest analog.** Closest is the metadata export in `app/layout.tsx:26-39`. Follow the Next 16 `MetadataRoute.Manifest` shape from RESEARCH, using the project palette (`app/globals.css:83,89` → `--background: #FFFBEB`, `--primary: #92400E`):
```ts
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

---

### `public/sw.js`, `public/offline.html`, `public/icons/*` — NEW

**No codebase analog.** Follow RESEARCH Patterns 2 and the icon `sips` commands. Constraints to preserve:
- `sw.js`: cache-first **only** `/_next/static/*`, `/icons/*`, `/manifest.webmanifest`; network-only for navigations and `/api/*`; precache only `/offline.html` (avoid `cache.addAll` 404 abort).
- `offline.html`: self-contained, branded, public (not behind auth).
- Icons: commit PNGs generated from `public/app-icon.svg`; `apple-touch-icon.png` is 180×180 PNG (iOS ignores SVG).

---

### `playwright.config.ts` + `e2e/*.spec.ts` — NEW

**No direct analog** (no Playwright, no `e2e/`). Test *authoring* style follows `tests/*.test.ts` (descriptive `test(...)` names, `assert`-style expectations), but use `@playwright/test` fixtures. Use the RESEARCH config: `testDir: "./e2e"`, `workers: 1` (shared DB), `webServer` running `npm run build && npm run start -- -p 3100`, Chromium + Pixel 5. Specs:
- `pwa-assets.spec.ts`: unauthenticated `GET /manifest.webmanifest` and `/offline.html` return 200 and are not login HTML.
- `offline-replay.spec.ts`: exactly one DB row after replay; no duplicate on second online transition.
- `cross-user-isolation.spec.ts`: A's queue/caches gone after sign-out; B has zero A data.
- `expired-session.spec.ts`: 401 surfaces "sign in to sync", item retained, re-login creates exactly one row.

DB helpers use `PrismaClient` against `TEST_DATABASE_URL`; sessions expire via `prisma.session.deleteMany`. Wait for `navigator.serviceWorker.ready` and a controlled page before asserting offline behavior.

---

### Unit tests — NEW

**Analog:** `tests/dates.test.ts` / `tests/stats.test.ts` / `tests/mood-validation.test.ts`.

**Style** (`tests/dates.test.ts:1-14`):
```ts
import test from "node:test"
import assert from "node:assert/strict"
import { todayInTimeZone, isValidTimeZone } from "../lib/dates"

test("todayInTimeZone resolves UTC boundaries and DST without host-local parsing", () => {
  assert.equal(todayInTimeZone("America/New_York", new Date("2026-03-08T06:59:00.000Z")), "2026-03-08")
  assert.equal(isValidTimeZone("Not/A_Timezone"), false)
})
```
- `tests/reminder-schedule.test.ts` → `localHourInTimeZone`, `isReminderDue` with fixed dates (`America/New_York` 2026-03-08 spring-forward, 2026-11-01 fall-back).
- `tests/reminder-sweep.test.ts` → `runReminderSweep` with stub `db`/`send`: skip existing entry, skip claimed day, claim-then-send, delete claim on failure, skip banned/invalid tz.
- `tests/offline-conflict.test.ts` → `isSameMoodPayload` normalization (activities order, null vs omitted, same-day different payload = no conflict).
- Extend `tests/session-cleanup.test.ts` (current lines 1-24) with `pwa-install-dismissed:<userId>` assertions.

---

## Shared Patterns

### Authentication / session guard
**Source:** `app/api/mood-entries/route.ts:16-19`, `app/api/user/profile/route.ts:17-20`, `lib/auth-actions.ts:7-38`
**Apply to:** Any new API route (none strictly required this phase) and any server module that needs the user id.
```ts
const session = await auth.api.getSession({ headers: await headers() })
if (!session) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}
const userId = session.user.id
```
Always scope Prisma queries by `session.user.id` / `userId`; never look up a `clientMutationId` without `userId`.

### JSON body + zod validation
**Source:** `lib/http.ts:3-27`, `app/api/user/profile/route.ts:40-46`, `app/api/mood-entries/route.ts:45-55`
**Apply to:** `app/api/user/profile/route.ts` (reminder fields), `app/api/mood-entries/route.ts` (clientMutationId).
```ts
const body = await readJson(request)
if (!body.ok) return body.response

const parsed = schema.safeParse(body.data)
if (!parsed.success) {
  return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
}
```
`readJson` returns a prebuilt 400 for invalid JSON/objects; prefer it for new code, but the mood route's inline try/catch is equivalent.

### Unique-violation handling (P2002)
**Source:** `lib/auth.ts` already uses `code === "P2002"`; Prisma error class lives in `prisma/generated/prisma`.
**Apply to:** `app/api/mood-entries/route.ts` (idempotent create) and `lib/reminders/sweep.ts` (delivery claim).
```ts
function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
}
```
The DB is the only authority; catch and re-read, don't pre-check only.

### Server-only modules
**Source:** `lib/email.ts:1`, `lib/achievements.ts:1`, `lib/auth-actions.ts:1`
**Apply to:** `lib/reminders/sweep.ts`, `lib/reminders/scheduler.ts` (and `instrumentation.ts` imports them dynamically).
```ts
import "server-only"
```

### Browser storage / SSR guard
**Source:** `lib/session-cleanup.ts:24-38`, `components/wizard/wizard-provider.tsx:160-202`
**Apply to:** `lib/offline/db.ts`, `lib/offline/replay.ts`, `components/pwa/install-prompt.tsx`, `components/offline/offline-provider.tsx`.
```ts
if (typeof window === "undefined") return
try { /* localStorage / IndexedDB */ } catch { /* private mode */ }
```
All user-scoped keys use `prefix:${userId}` and must be registered in `SCOPED_USER_DATA_PREFIXES`.

### Global singleton guard
**Source:** `lib/prisma.ts:15-19`
**Apply to:** `lib/reminders/scheduler.ts`.
```ts
const globalForX = globalThis as unknown as { xStarted?: boolean }
```

### React Query invalidation after writes
**Source:** `hooks/use-mood-entry.ts:20-34`, `hooks/use-profile.ts:11-27`, `lib/query-client.ts:25-31`
**Apply to:** `lib/offline/replay.ts`, `components/offline/offline-provider.tsx`.
Invalidate `mood-entries`, `history`, `stats`, `streak`, `analytics`, `calendar`, `achievements` after a successful replay. Use `getQueryClient()` outside React.

### Settings card UI
**Source:** `components/settings/data-export.tsx:38-56`, `components/settings/achievement-summary.tsx:27-46`
**Apply to:** `components/settings/reminder-settings.tsx`, `components/settings/install-app.tsx`.
```tsx
<Card>
  <CardHeader>
    <CardTitle>...</CardTitle>
    <CardDescription>...</CardDescription>
  </CardHeader>
  <CardContent className="space-y-3">...</CardContent>
</Card>
```
Include loading (`role="status"`), error (`role="alert"`), and retry states as the existing cards do.

### Dialog primitive
**Source:** `components/ui/dialog.tsx:10-119`
**Apply to:** `components/offline/conflict-dialog.tsx`.
Use `Dialog`, `DialogContent`, `DialogHeader/Title/Description`, `DialogFooter` from `@/components/ui/dialog`; do not import a new dialog library.

### Toast feedback
**Source:** `components/ui/toast.tsx:24`, `components/settings/data-export.tsx:26-32`
**Apply to:** offline queue states, install dismissal, reminder save.
```ts
addToast({ message: "Saved offline — will sync", variant: "success" })
```
Use `variant: "error"` for failures (maps to `role="alert"`).

### Test style
**Source:** `tests/*.test.ts`, `package.json:11`
**Apply to:** all new unit tests.
```ts
import test from "node:test"
import assert from "node:assert/strict"
import { fn } from "../lib/module"

test("descriptive behaviour", () => {
  assert.equal(fn(input), expected)
})
```
Import via relative paths (`../lib/...`), as existing tests do, so `tsx --test` works without alias resolution.

---

## No Analog Found

Files with no close match. Planner should use the RESEARCH patterns verbatim.

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `public/sw.js` | worker | event-driven | No service worker exists; hand-written per locked decision. |
| `public/offline.html` | static asset | file-I/O | No static HTML in `public/` (only SVGs). |
| `public/icons/*.png` | static asset | file-I/O | Binary icons generated once with `sips`; no image pipeline in repo. |
| `instrumentation.ts` | config | event-driven | No instrumentation entrypoint exists yet. |
| `app/manifest.ts` | config (metadata route) | transform | No metadata route exists; follow Next 16 `MetadataRoute.Manifest`. |
| `e2e/*.spec.ts` | test | browser/event-driven | No Playwright or `e2e/` directory; only `node:test` unit tests. |
| `playwright.config.ts` | config (test) | request-response | No browser-test config; model structure on `next.config.ts`. |

> `lib/offline/store.ts` has an exact analog (`hooks/use-mobile.ts`), but IndexedDB itself (`lib/offline/db.ts`) and the SW/replay orchestration are genuinely new territory — rely on RESEARCH Patterns 2-6.

## Metadata

**Analog search scope:** `app/`, `components/`, `hooks/`, `lib/`, `types/`, `prisma/`, `tests/`, `public/`, root config (`Dockerfile`, `proxy.ts`, `next.config.ts`, `package.json`, `entrypoint.sh`).
**Files scanned:** 40+ (all primary analogs read in full; settings/tests and PWA-adjacent components read selectively).
**Pattern extraction date:** 2026-12-05
