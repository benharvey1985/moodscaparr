import test from "node:test"
import assert from "node:assert/strict"
import { buildTrustedOrigins } from "../lib/auth-origins"

test("production trusts the configured URL and explicit trusted origins", () => {
  const origins = buildTrustedOrigins({
    NODE_ENV: "production",
    BETTER_AUTH_URL: "http://localhost:8080",
    BETTER_AUTH_TRUSTED_ORIGINS: "http://192.168.0.20:8080, https://moods.example.com",
  })

  assert.ok(origins.includes("http://localhost:8080"))
  assert.ok(origins.includes("http://192.168.0.20:8080"))
  assert.ok(origins.includes("https://moods.example.com"))
})

test("production does not auto-trust local aliases that were not configured", () => {
  const origins = buildTrustedOrigins({
    NODE_ENV: "production",
    BETTER_AUTH_URL: "https://moods.example.com",
  })

  assert.deepEqual(origins, ["https://moods.example.com"])
})

test("development auto-trusts localhost aliases", () => {
  const origins = buildTrustedOrigins({ NODE_ENV: "development" })

  assert.ok(origins.includes("http://localhost:3000"))
  assert.ok(origins.includes("http://localhost:8080"))
  assert.ok(origins.includes("http://127.0.0.1:8080"))
})

test("blank, malformed, and non-http entries are ignored", () => {
  const origins = buildTrustedOrigins({
    NODE_ENV: "production",
    BETTER_AUTH_URL: "not a url",
    BETTER_AUTH_TRUSTED_ORIGINS: "ftp://example.com,,   ,http://ok.example:8080/path",
  })

  assert.deepEqual(origins, ["http://ok.example:8080"])
})
