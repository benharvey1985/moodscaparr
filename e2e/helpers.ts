import { expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test"
import { loadEnvConfig } from "@next/env"
import { PrismaClient } from "../prisma/generated/prisma"
import { PrismaPg } from "@prisma/adapter-pg"

// Playwright workers do not run through Next, so load .env/.env.local here.
loadEnvConfig(process.cwd())

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error(
    "E2E requires DATABASE_URL or TEST_DATABASE_URL in .env.local (run loadEnvConfig)."
  )
}

const origin = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100"

const adapter = new PrismaPg({ connectionString: databaseUrl, max: 5 })
export const prisma = new PrismaClient({ adapter })

export interface E2eUser {
  id: string
  email: string
  password: string
  name: string
}

export function uniqueEmail(label = "user"): string {
  return `e2e+${label}-${crypto.randomUUID()}@example.test`
}

export function makeUser(label = "user"): E2eUser {
  return {
    id: "",
    email: uniqueEmail(label),
    password: "Password123!",
    name: `E2E ${label}`,
  }
}

// Tests may only ever change rows for e2e+…@example.test users. A writable
// app-wide setting is therefore gated behind an explicitly disposable database.
export async function ensureOpenRegistration(): Promise<void> {
  const setting = await prisma.appSetting.findUnique({ where: { key: "invite_only" } })
  if (setting?.value !== "true") {
    if (!setting && process.env.TEST_DATABASE_URL) {
      await prisma.appSetting.create({ data: { key: "invite_only", value: "false" } })
    }
    return
  }
  if (!process.env.TEST_DATABASE_URL) {
    throw new Error(
      "E2E database has invite_only=true. Set TEST_DATABASE_URL to a disposable database before running E2E."
    )
  }
  await prisma.appSetting.update({
    where: { key: "invite_only" },
    data: { value: "false" },
  })
}

function postJson(context: APIRequestContext, path: string, data: Record<string, string>) {
  return context.post(path, {
    data,
    headers: { origin },
  })
}

// Better Auth limits sign-in/sign-up to 3 requests per 10s per IP. Back off the
// way the server asks instead of failing a spec that is otherwise correct.
async function postAuth(
  context: APIRequestContext,
  path: string,
  data: Record<string, string>
) {
  let response = await postJson(context, path, data)
  for (let attempt = 0; attempt < 4 && response.status() === 429; attempt += 1) {
    const retryAfter = Number(response.headers()["x-retry-after"] ?? "10")
    await new Promise((resolve) => setTimeout(resolve, (retryAfter + 1) * 1000))
    response = await postJson(context, path, data)
  }
  return response
}

export async function signIn(context: BrowserContext, user: E2eUser): Promise<void> {
  const response = await postAuth(context.request, "/api/auth/sign-in/email", {
    email: user.email,
    password: user.password,
  })
  if (!response.ok()) {
    throw new Error(`Sign-in failed (${response.status()}): ${await response.text()}`)
  }
}

export async function signUpAndSignIn(
  context: BrowserContext,
  user: E2eUser
): Promise<E2eUser> {
  const response = await postAuth(context.request, "/api/auth/sign-up/email", {
    email: user.email,
    password: user.password,
    name: user.name,
  })
  if (!response.ok()) {
    throw new Error(`Sign-up failed (${response.status()}): ${await response.text()}`)
  }
  const body = (await response.json().catch(() => null)) as { user?: { id?: string } } | null
  const record = await prisma.user.findUnique({ where: { email: user.email } })
  const id = body?.user?.id ?? record?.id
  if (!id) throw new Error(`Sign-up returned no user id for ${user.email}`)

  // Skip the first-run tour for synthetic users so it cannot intercept clicks.
  await prisma.userProfile.upsert({
    where: { id },
    create: { id, timezone: "UTC", onboardingComplete: true },
    update: { timezone: "UTC", onboardingComplete: true },
  })

  await signIn(context, user)
  return { ...user, id }
}

export async function deleteE2eUsers(): Promise<void> {
  await prisma.user.deleteMany({
    where: {
      AND: [
        { email: { startsWith: "e2e+" } },
        { email: { endsWith: "@example.test" } },
      ],
    },
  })
}

export function countMoodEntries(userId: string): Promise<number> {
  return prisma.moodEntry.count({ where: { userId } })
}

export async function waitForController(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
      timeout: 15_000,
    })
    .toBe(true)
}

export interface CachedEntry {
  url: string
  contentType: string | null
}

export async function readCacheEntries(page: Page): Promise<CachedEntry[]> {
  return page.evaluate(async () => {
    const result: { url: string; contentType: string | null }[] = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      for (const request of await cache.keys()) {
        const response = await cache.match(request)
        result.push({
          url: request.url,
          contentType: response?.headers.get("content-type") ?? null,
        })
      }
    }
    return result
  })
}

export interface BrowserOutboxItem {
  id: string
  userId: string
  status: string
  createdAt: string
}

export async function readOutbox(page: Page): Promise<BrowserOutboxItem[]> {
  return page.evaluate(async () => {
    const databases = (await indexedDB.databases?.()) ?? []
    if (!databases.some((database) => database.name === "moodscaparr-offline")) return []

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("moodscaparr-offline", 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"))
    })
    if (!db.objectStoreNames.contains("outbox")) {
      db.close()
      return []
    }
    return new Promise<BrowserOutboxItem[]>((resolve, reject) => {
      const transaction = db.transaction("outbox", "readonly")
      const request = transaction.objectStore("outbox").getAll()
      request.onsuccess = () => {
        const rows = request.result as BrowserOutboxItem[]
        db.close()
        resolve(rows)
      }
      request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed"))
    })
  })
}

export async function gotoDashboard(page: Page): Promise<void> {
  await page.goto("/dashboard")
  await expect(page.getByRole("button", { name: "Positive" })).toBeVisible()
}

export async function queueOfflineMood(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Positive" }).click()
  await page.getByRole("button", { name: "Ecstatic" }).click()
  await expect(page.getByText("Saved offline — will sync")).toBeVisible()
}
