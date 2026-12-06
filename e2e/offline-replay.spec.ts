import { expect, test } from "@playwright/test"
import {
  countMoodEntries,
  deleteE2eUsers,
  ensureOpenRegistration,
  gotoDashboard,
  makeUser,
  queueOfflineMood,
  readCacheEntries,
  signUpAndSignIn,
  waitForController,
} from "./helpers"

test.describe("offline replay", () => {
  test.beforeAll(async () => {
    await ensureOpenRegistration()
  })

  test.afterAll(async () => {
    await deleteE2eUsers()
  })

  test("one offline create becomes exactly one row and the cache stays private", async ({
    page,
    context,
  }) => {
    const user = await signUpAndSignIn(context, makeUser("replay"))

    await gotoDashboard(page)
    await waitForController(page)
    await gotoDashboard(page)
    expect(
      await page.evaluate(() => Boolean(navigator.serviceWorker.controller))
    ).toBe(true)

    const cacheEntries = await readCacheEntries(page)
    const forbiddenPaths = ["/api/", "/dashboard", "/history", "/settings", "/wizard", "/auth/"]
    for (const entry of cacheEntries) {
      const pathname = new URL(entry.url).pathname
      expect(
        forbiddenPaths.some((prefix) => pathname === prefix || pathname.startsWith(prefix)),
        `unexpected cached path ${pathname}`
      ).toBe(false)
      if (entry.contentType?.includes("text/html")) {
        expect(pathname).toBe("/offline.html")
      }
    }

    await context.setOffline(true)
    await queueOfflineMood(page)

    await context.setOffline(false)
    await expect
      .poll(() => countMoodEntries(user.id), { timeout: 20_000 })
      .toBe(1)

    await page.reload()
    await expect(page.getByRole("button", { name: "Positive" })).toBeVisible()
    expect(await countMoodEntries(user.id)).toBe(1)

    // A second online transition must not create a duplicate.
    await context.setOffline(true)
    await context.setOffline(false)
    await expect
      .poll(() => countMoodEntries(user.id), { timeout: 10_000 })
      .toBe(1)
  })
})
