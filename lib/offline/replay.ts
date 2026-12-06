import {
  createMoodEntry,
  fetchMoodEntries,
  MoodApiError,
} from "../api/mood-entries"
import { getQueryClient } from "../query-client"
import { isSameMoodPayload } from "./conflict"
import { deleteOutboxItem, listOutbox, updateOutboxItem } from "./db"
import type { OutboxItem } from "./types"
import type { MoodEntry } from "../../types/mood"

const MAX_PER_SWEEP = 20

const REPLAYABLE_QUERY_KEYS = [
  ["mood-entries"],
  ["history"],
  ["stats"],
  ["streak"],
  ["analytics"],
  ["calendar"],
  ["achievements"],
] as const

export interface ReplayDeps {
  list: (userId: string) => Promise<OutboxItem[]>
  update: (item: OutboxItem) => Promise<unknown>
  remove: (id: string) => Promise<unknown>
  fetchKnown: () => Promise<MoodEntry[]>
  create: (payload: OutboxItem["payload"]) => Promise<unknown>
  invalidate: () => Promise<unknown> | unknown
  now: () => string
}

function defaultInvalidate(): Promise<unknown[]> {
  const queryClient = getQueryClient()
  return Promise.all(
    REPLAYABLE_QUERY_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey }))
  )
}

const defaultDeps: ReplayDeps = {
  list: listOutbox,
  update: updateOutboxItem,
  remove: deleteOutboxItem,
  fetchKnown: fetchMoodEntries,
  create: createMoodEntry,
  invalidate: defaultInvalidate,
  now: () => new Date().toISOString(),
}

// One sweep per tab: overlapping triggers must not double-POST the same item.
let inFlight = false

export async function replayOutbox(
  userId: string,
  overrides: Partial<ReplayDeps> = {}
): Promise<void> {
  if (inFlight) return
  inFlight = true
  const deps = { ...defaultDeps, ...overrides }
  try {
    const items = (await deps.list(userId))
      .filter((item) => item.status === "pending" || item.status === "auth")
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, MAX_PER_SWEEP)

    const known = await deps.fetchKnown().catch(() => null)

    for (const item of items) {
      const duplicate = known?.find((entry) => isSameMoodPayload(entry, item.payload))
      if (duplicate) {
        await deps.update({ ...item, status: "conflict", conflict: { existingId: duplicate.id } })
        continue
      }

      try {
        // item.payload.clientMutationId is the idempotency key; a replay answers 200, not a duplicate.
        await deps.create(item.payload)
        await deps.remove(item.id)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (error instanceof MoodApiError && (error.status === 401 || error.status === 403)) {
          // Session is gone: keep the item and stop so the user can sign in and retry.
          await deps.update({ ...item, status: "auth", lastError: message })
          break
        }
        if (error instanceof MoodApiError && error.status === 400) {
          await deps.update({ ...item, status: "conflict", lastError: message })
          continue
        }
        await deps.update({ ...item, status: "pending", attempts: item.attempts + 1, lastError: message })
      }
    }

    await deps.invalidate()
  } finally {
    inFlight = false
  }
}
