import test from "node:test"
import assert from "node:assert/strict"
import { replayOutbox, type ReplayDeps } from "../lib/offline/replay"
import { MoodApiError } from "../lib/api/mood-entries"
import type { OutboxItem } from "../lib/offline/types"
import type { MoodEntry } from "../types/mood"

function makeItem(overrides: Partial<OutboxItem> = {}): OutboxItem {
  const id = overrides.id ?? crypto.randomUUID()
  return {
    id,
    userId: "user-a",
    payload: {
      category: "NEUTRAL",
      moodIndex: 0,
      intensity: 5,
      localDate: "2026-05-01",
      clientMutationId: id,
    },
    createdAt: "2026-05-01T10:00:00.000Z",
    attempts: 0,
    status: "pending",
    ...overrides,
  }
}

function knownEntry(item: OutboxItem): MoodEntry {
  return {
    id: "server-1",
    userId: item.userId,
    category: item.payload.category,
    moodIndex: item.payload.moodIndex,
    intensity: item.payload.intensity,
    localDate: item.payload.localDate,
    date: "2026-05-01T12:00:00.000Z",
    activities: item.payload.activities ?? [],
    weather: item.payload.weather ?? null,
    sleepHours: item.payload.sleepHours ?? null,
    sleepQuality: item.payload.sleepQuality ?? null,
    energyLevel: item.payload.energyLevel ?? null,
    stressLevel: item.payload.stressLevel ?? null,
    reflection1: item.payload.reflection1 ?? null,
    reflection2: item.payload.reflection2 ?? null,
    reflection3: item.payload.reflection3 ?? null,
    reflection4: item.payload.reflection4 ?? null,
    createdAt: "2026-05-01T10:00:00.000Z",
    updatedAt: "2026-05-01T10:00:00.000Z",
  }
}

function harness(items: OutboxItem[], known: MoodEntry[] = []) {
  const created: Array<OutboxItem["payload"]> = []
  const removed: string[] = []
  const updated: OutboxItem[] = []
  let invalidations = 0

  const deps: Partial<ReplayDeps> = {
    list: async () => items,
    update: async (item) => {
      updated.push(item)
    },
    remove: async (id) => {
      removed.push(id)
    },
    fetchKnown: async () => known,
    create: async (payload) => {
      created.push(payload)
    },
    invalidate: () => {
      invalidations += 1
    },
    now: () => "2026-05-01T10:00:00.000Z",
  }

  return { deps, created, removed, updated, invalidations: () => invalidations }
}

test("successful replay creates once per item, removes each, and invalidates once", async () => {
  const first = makeItem({ createdAt: "2026-05-01T10:00:00.000Z" })
  const second = makeItem({ createdAt: "2026-05-01T11:00:00.000Z" })
  const h = harness([first, second])

  await replayOutbox("user-a", h.deps)

  assert.equal(h.created.length, 2)
  assert.equal(h.created[0].clientMutationId, first.id)
  assert.deepEqual(new Set(h.removed), new Set([first.id, second.id]))
  assert.equal(h.invalidations(), 1)
})

test("a duplicate of a known entry becomes a conflict and is not POSTed", async () => {
  const queued = makeItem()
  const h = harness([queued], [knownEntry(queued)])

  await replayOutbox("user-a", h.deps)

  assert.equal(h.created.length, 0)
  assert.equal(h.updated.length, 1)
  assert.equal(h.updated[0].status, "conflict")
  assert.equal(h.updated[0].conflict?.existingId, "server-1")
})

test("401 marks auth, stops the sweep, and keeps later items untouched", async () => {
  const first = makeItem({ createdAt: "2026-05-01T10:00:00.000Z" })
  const second = makeItem({ createdAt: "2026-05-01T11:00:00.000Z" })
  const h = harness([first, second])
  h.deps.create = async () => {
    throw new MoodApiError("Unauthorized", 401)
  }

  await replayOutbox("user-a", h.deps)

  assert.equal(h.updated.length, 1)
  assert.equal(h.updated[0].id, first.id)
  assert.equal(h.updated[0].status, "auth")
  assert.equal(h.removed.length, 0)
})

test("400 marks the item as a conflict without an existing id", async () => {
  const queued = makeItem()
  const h = harness([queued])
  h.deps.create = async () => {
    throw new MoodApiError("Invalid body", 400)
  }

  await replayOutbox("user-a", h.deps)

  assert.equal(h.updated[0].status, "conflict")
  assert.equal(h.updated[0].conflict?.existingId, undefined)
})

test("a network failure leaves the item pending with an incremented attempt count", async () => {
  const queued = makeItem({ attempts: 2 })
  const h = harness([queued])
  h.deps.create = async () => {
    throw new TypeError("fetch failed")
  }

  await replayOutbox("user-a", h.deps)

  assert.equal(h.updated[0].status, "pending")
  assert.equal(h.updated[0].attempts, 3)
  assert.equal(h.removed.length, 0)
})

test("a failing item does not abort the following item", async () => {
  const first = makeItem({ createdAt: "2026-05-01T10:00:00.000Z" })
  const second = makeItem({ createdAt: "2026-05-01T11:00:00.000Z" })
  const h = harness([first, second])
  h.deps.create = async (payload) => {
    if (payload.clientMutationId === first.id) throw new TypeError("fetch failed")
    h.created.push(payload)
  }

  await replayOutbox("user-a", h.deps)

  assert.deepEqual(h.removed, [second.id])
  assert.equal(h.updated[0].status, "pending")
})

test("concurrent calls run a single sweep", async () => {
  const items = [makeItem(), makeItem(), makeItem()]
  const h = harness(items)

  await Promise.all([replayOutbox("user-a", h.deps), replayOutbox("user-a", h.deps)])

  assert.equal(h.created.length, 3)
  assert.equal(h.removed.length, 3)
  assert.equal(h.invalidations(), 1)
})
