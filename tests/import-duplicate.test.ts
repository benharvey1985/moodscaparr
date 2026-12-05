import test from "node:test"
import assert from "node:assert/strict"
import { moodImportEntrySchema } from "../lib/mood-validation"
import { decideImportAction } from "../lib/api/import-plan"

const validEntry = {
  category: "NEUTRAL" as const,
  moodIndex: 0,
  intensity: 5,
  date: "2026-05-01",
}

test("import rejects a garbage date before normalization", () => {
  assert.equal(
    moodImportEntrySchema.safeParse({ ...validEntry, date: "garbage" }).success,
    false
  )
})

test("import accepts date-only and ISO timestamp dates", () => {
  assert.equal(
    moodImportEntrySchema.safeParse({ ...validEntry, date: "2026-05-01" }).success,
    true
  )
  assert.equal(
    moodImportEntrySchema.safeParse({
      ...validEntry,
      date: "2026-05-01T12:00:00.000Z",
    }).success,
    true
  )
})

test("import keeps an explicit localDate when date is an ISO timestamp", () => {
  assert.equal(
    moodImportEntrySchema.safeParse({
      ...validEntry,
      date: "2026-05-01T12:00:00.000Z",
      localDate: "2026-05-01",
    }).success,
    true
  )
})

const userId = "user-1"

test("import skips an id row the same user already has with the same content", () => {
  assert.equal(
    decideImportAction({
      entryId: "entry-1",
      existingSameId: { userId, sameContent: true },
      existingSameDay: null,
      userId,
    }),
    "skip"
  )
})

test("import conflicts on another owner or changed content for the same id", () => {
  assert.equal(
    decideImportAction({
      entryId: "entry-1",
      existingSameId: { userId: "other-user", sameContent: true },
      existingSameDay: null,
      userId,
    }),
    "conflict"
  )
  assert.equal(
    decideImportAction({
      entryId: "entry-1",
      existingSameId: { userId, sameContent: false },
      existingSameDay: null,
      userId,
    }),
    "conflict"
  )
})

test("import conflicts when a row already owns the local day without an id", () => {
  assert.equal(
    decideImportAction({
      entryId: undefined,
      existingSameId: null,
      existingSameDay: { id: "existing-entry" },
      userId,
    }),
    "conflict"
  )
})

test("import conflicts when an unknown id would land on an existing local day", () => {
  assert.equal(
    decideImportAction({
      entryId: "entry-2",
      existingSameId: null,
      existingSameDay: { id: "existing-entry" },
      userId,
    }),
    "conflict"
  )
})

test("import creates when the local day is free", () => {
  assert.equal(
    decideImportAction({
      entryId: undefined,
      existingSameId: null,
      existingSameDay: null,
      userId,
    }),
    "create"
  )
  assert.equal(
    decideImportAction({
      entryId: "entry-3",
      existingSameId: null,
      existingSameDay: null,
      userId,
    }),
    "create"
  )
})
