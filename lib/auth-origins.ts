function configuredOrigin(value: string | undefined): string | null {
  if (!value?.trim()) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    return url.origin
  } catch {
    return null
  }
}

/**
 * Origins Better Auth will accept for sign-in/sign-up requests.
 * Pure so it can be unit-tested without loading Prisma or `server-only`.
 *
 * `BETTER_AUTH_URL` and `BETTER_AUTH_TRUSTED_ORIGINS` are the operator knobs.
 * localhost aliases are only auto-added outside production; a LAN or custom
 * domain in production must be listed in `BETTER_AUTH_TRUSTED_ORIGINS`.
 */
export function buildTrustedOrigins(env: NodeJS.ProcessEnv): string[] {
  const origins = new Set<string>()
  const addOrigin = (value: string | undefined) => {
    const origin = configuredOrigin(value)
    if (origin) origins.add(origin)
  }

  addOrigin(env.BETTER_AUTH_URL)
  for (const origin of (env.BETTER_AUTH_TRUSTED_ORIGINS ?? "").split(",")) {
    addOrigin(origin)
  }

  if (env.NODE_ENV !== "production") {
    addOrigin("http://localhost:3000")
    addOrigin("http://localhost:8080")
    addOrigin("http://localhost:3100")
    addOrigin("http://127.0.0.1:3000")
    addOrigin("http://127.0.0.1:8080")
    addOrigin("http://127.0.0.1:3100")
  }

  return [...origins]
}
