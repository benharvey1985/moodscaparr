import test from "node:test"
import assert from "node:assert/strict"
import { isSameMoodPayload, planConflictResolution } from "../lib/offline/conflict"
import type { OutboxItem } from "../lib/offline/types"

const base = {
  localDate: "2026-05-01",
  category: "NEUTRAL" as const,
  moodIndex: 2,
  intensity: 5,
  activities: ["Work", "Exercise"],
  weather: "Sunny",
  sleepHours: 7,
  sleepQuality: "Good",
  energyLevel: 6,
  stressLevel: 3,
  reflection1: "a",
  reflection2: null,
  reflection3: undefined,
  reflection4: "d",
}

function item(conflict?: { existingId?: string }): Pick<OutboxItem, "conflict"> {
  return conflict ? { conflict } : {}
}

test("identical payloads compare equal", () => {
  assert.equal(isSameMoodPayload(base, { ...base }), true)
})

test("activity order does not matter", () => {
  assert.equal(isSameMoodPayload(base, { ...base, activities: ["Exercise", "Work"] }), true)
})

test("null and omitted fields are equal", () => {
  assert.equal(
    isSameMoodPayload({ ...base, weather: null }, { ...base, weather: undefined }),
    true
  )
  assert.equal(
    isSameMoodPayload({ ...base, sleepHours: null }, { ...base, sleepHours: null }),
    true
  )
})

test("same local day with a different mood or intensity is not a duplicate", () => {
  assert.equal(isSameMoodPayload(base, { ...base, moodIndex: 3 }), false)
  assert.equal(isSameMoodPayload(base, { ...base, intensity: 6 }), false)
  assert.equal(isSameMoodPayload(base, { ...base, category: "POSITIVE" }), false)
})

test("reflection differences are not duplicates", () => {
  assert.equal(isSameMoodPayload(base, { ...base, reflection1: "different" }), false)
})

test("replace with an existing id plans an update against that id", () => {
  assert.deepEqual(planConflictResolution("replace", item({ existingId: "entry-1" })), {
    op: "update",
    existingId: "entry-1",
  })
})

test("replace without an existing id prefills and never emits an update", () => {
  const result = planConflictResolution("replace", item())
  assert.deepEqual(result, { op: "prefill" })
  assert.equal(result.op === "update", false)
})

test("keep plans a create with a fresh mutation id", () => {
  assert.deepEqual(planConflictResolution("keep", item({ existingId: "entry-1" })), {
    op: "create",
    newMutationId: true,
  })
})

test("discard plans a queue delete with no server call", () => {
  assert.deepEqual(planConflictResolution("discard", item({ existingId: "entry-1" })), {
    op: "delete",
  })
})
