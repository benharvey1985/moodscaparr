import { getQueryClient } from "./query-client"
import { deleteOutboxForUser } from "./offline/db"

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
  "pwa-install-dismissed:",
  "offline-conflict-draft:",
]

const STATIC_CACHE_PREFIX = "moodscaparr-static-"

export function shouldClearUserDataKey(key: string, userId?: string): boolean {
  if (LEGACY_USER_DATA_KEYS.has(key)) return true
  if (userId) {
    return SCOPED_USER_DATA_PREFIXES.some((prefix) => key === `${prefix}${userId}`)
  }
  return SCOPED_USER_DATA_PREFIXES.some((prefix) => key.startsWith(prefix))
}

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

export function clearUserScopedData(userId?: string): void {
  if (typeof window === "undefined") return

  // Deliberately does NOT touch the offline outbox: `clearLegacyUserData()` runs on
  // every login (including re-login after an expired session), and deleting the
  // retained queue here would silently drop the user's log. Other users' items are
  // purged by OfflineProvider; this user's items by clearOfflineDataForUser below.
  const queryClient = getQueryClient()
  void queryClient.cancelQueries().catch(() => {
    // Cache clearing below still removes all user-scoped query state.
  })
  queryClient.clear()
  clearStoredUserData(userId)
}

/** Sign-out / account deletion: drop this user's queue and every non-static SW cache. */
export async function clearOfflineDataForUser(userId: string): Promise<void> {
  if (typeof window === "undefined") return

  try {
    await deleteOutboxForUser(userId)
  } catch {
    // Private mode / blocked upgrade: the provider's cross-user purge is the backstop.
  }

  if (!("caches" in window)) return
  try {
    const keys = await caches.keys()
    await Promise.all(
      keys
        .filter((key) => !key.startsWith(STATIC_CACHE_PREFIX))
        .map((key) => caches.delete(key))
    )
  } catch {
    // Cache Storage can be unavailable; static assets are rebuilt on the next visit.
  }
}

export function clearLegacyUserData(): void {
  // Account changes clear every scoped key too, so a previous user's draft cannot
  // be hydrated by the next account even if its user id is no longer known.
  clearUserScopedData()
}
