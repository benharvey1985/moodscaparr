import { expect, test } from "@playwright/test"
import {
  countMoodEntries,
  deleteE2eUsers,
  ensureOpenRegistration,
  gotoDashboard,
  makeUser,
  prisma,
  queueOfflineMood,
  readOutbox,
  signIn,
  signUpAndSignIn,
  waitForController,
} from "./helpers"

test.describe("expired session replay", () => {
  test.beforeAll(async () => {
    await ensureOpenRegistration()
  })

  test.afterAll(async () => {
    await deleteE2eUsers()
  })

  test("a 401 keeps the queued item and re-login replays it exactly once", async ({
    page,
    context,
  }) => {
    const user = await signUpAndSignIn(context, makeUser("expired"))

    await gotoDashboard(page)
    await waitForController(page)
    await gotoDashboard(page)

    await context.setOffline(true)
    await queueOfflineMood(page)

    // Expire the session while the app page is still mounted.
    await prisma.session.deleteMany({ where: { userId: user.id } })

    await context.setOffline(false)
    await expect(page.getByText("Session expired — sign in to sync.")).toBeVisible({
      timeout: 20_000,
    })

    const retained = await readOutbox(page)
    expect(retained.filter((item) => item.userId === user.id)).toHaveLength(1)

    // Sign the existing user in again (not a new account), then replay.
    await signIn(context, user)
    await page.reload()
    await expect(page.getByRole("button", { name: "Positive" })).toBeVisible()

    await expect
      .poll(() => countMoodEntries(user.id), { timeout: 20_000 })
      .toBe(1)
    await expect.poll(async () => (await readOutbox(page)).length, { timeout: 20_000 }).toBe(0)
  })
})
