import { expect, test } from "@playwright/test"
import {
  deleteE2eUsers,
  ensureOpenRegistration,
  gotoDashboard,
  makeUser,
  signUpAndSignIn,
} from "./helpers"

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"

test.describe("install prompt", () => {
  test.use({ userAgent: IPHONE_UA, viewport: { width: 390, height: 844 } })

  test.beforeAll(async () => {
    await ensureOpenRegistration()
  })

  test.afterAll(async () => {
    await deleteE2eUsers()
  })

  test("iOS shows the Add to Home Screen guide", async ({ page, context }) => {
    const user = makeUser("ios")
    await signUpAndSignIn(context, user)
    await gotoDashboard(page)

    await expect(page.getByText("Add to Home Screen")).toBeVisible()
    await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0)
  })

  test("standalone display mode renders no install affordance", async ({ page, context }) => {
    const user = makeUser("standalone")
    await signUpAndSignIn(context, user)

    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window)
      window.matchMedia = (query: string) => {
        if (query.includes("display-mode: standalone")) {
          return {
            matches: true,
            media: query,
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
          } as MediaQueryList
        }
        return original(query)
      }
    })

    await gotoDashboard(page)
    await expect(page.getByText("Add to Home Screen")).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0)
  })
})
