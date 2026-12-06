import { expect, test } from "@playwright/test"
import {
  deleteE2eUsers,
  ensureOpenRegistration,
  gotoDashboard,
  makeUser,
  prisma,
  queueOfflineMood,
  readOutbox,
  signUpAndSignIn,
  waitForController,
} from "./helpers"

test.describe("cross-user isolation", () => {
  test.beforeAll(async () => {
    await ensureOpenRegistration()
  })

  test.afterAll(async () => {
    await deleteE2eUsers()
  })

  test("a queued log is never replayed under the next account", async ({ page, context }) => {
    const userA = await signUpAndSignIn(context, makeUser("a"))

    await gotoDashboard(page)
    await waitForController(page)
    await gotoDashboard(page)

    await context.setOffline(true)
    await queueOfflineMood(page)

    // Positive control: A's queue exists before the switch.
    const queued = await readOutbox(page)
    expect(queued.filter((item) => item.userId === userA.id)).toHaveLength(1)

    // End A's session without a replay, then sign B in to the same browser profile.
    await context.clearCookies()
    await context.setOffline(false)

    const userB = await signUpAndSignIn(context, makeUser("b"))
    await page.reload()
    await expect(page.getByRole("button", { name: "Positive" })).toBeVisible()

    await expect.poll(async () => (await readOutbox(page)).length, { timeout: 20_000 }).toBe(0)

    const remaining = await readOutbox(page)
    expect(remaining.filter((item) => item.userId === userA.id)).toHaveLength(0)
    expect(remaining.filter((item) => item.userId === userB.id)).toHaveLength(0)

    expect(await prisma.moodEntry.count({ where: { userId: userB.id } })).toBe(0)
    const aRows = await prisma.moodEntry.findMany({ where: { userId: userA.id } })
    expect(aRows.every((row) => row.userId === userA.id)).toBe(true)
  })
})
