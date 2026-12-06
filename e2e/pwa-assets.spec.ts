import { expect, test } from "@playwright/test"

test.describe("public PWA assets", () => {
  test("manifest is public, valid, and lists install icons", async ({ request }) => {
    const response = await request.get("/manifest.webmanifest")
    expect(response.status()).toBe(200)

    const manifest = (await response.json()) as {
      name?: string
      start_url?: string
      icons?: { src: string; sizes: string; purpose?: string }[]
    }
    expect(manifest.name).toBeTruthy()
    expect(manifest.start_url).toBeTruthy()

    const icons = manifest.icons ?? []
    expect(icons.some((icon) => icon.sizes === "192x192")).toBe(true)
    expect(icons.some((icon) => icon.sizes === "512x512")).toBe(true)
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true)

    for (const icon of icons) {
      const iconResponse = await request.get(icon.src)
      expect(iconResponse.status(), icon.src).toBe(200)
    }
  })

  test("offline page is public and is not a login page", async ({ request }) => {
    const response = await request.get("/offline.html")
    expect(response.status()).toBe(200)
    const body = await response.text()
    expect(body).not.toContain('type="password"')
    expect(body).not.toContain("/auth/login")
    expect(body).toContain("offline")
  })

  test("service worker is public and allowed at the root scope", async ({ request }) => {
    const response = await request.get("/sw.js")
    expect(response.status()).toBe(200)
    expect(response.headers()["service-worker-allowed"]).toBe("/")
    expect(await response.text()).toContain("caches")
  })
})
