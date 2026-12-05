import test from "node:test"
import assert from "node:assert/strict"
import {
  aggregateCalendarDay,
  groupEntriesByLocalDate,
} from "../components/calendar/calendar-data"

const entry = (
  id: string,
  localDate: string | null,
  category: "POSITIVE" | "NEUTRAL" | "NEGATIVE",
  intensity: number,
  createdAt: string
) => ({ id, localDate, category, intensity, createdAt })

test("grouping keeps every entry for a day in insertion order and skips invalid dates", () => {
  const first = entry("first", "2026-11-25", "POSITIVE", 8, "2026-11-25T08:00:00.000Z")
  const second = entry("second", "2026-11-25", "NEGATIVE", 3, "2026-11-25T20:00:00.000Z")
  const nullDate = entry("null", null, "NEUTRAL", 5, "2026-11-25T12:00:00.000Z")
  const impossibleDate = entry("bad", "2026-11-31", "NEUTRAL", 5, "2026-11-25T12:00:00.000Z")
  const malformed = entry("malformed", "25/11/2026", "NEUTRAL", 5, "2026-11-25T12:00:00.000Z")

  const groups = groupEntriesByLocalDate([first, second, nullDate, impossibleDate, malformed])

  assert.equal(groups.size, 1)
  const day = groups.get("2026-11-25")
  assert.ok(day)
  assert.deepEqual(day.map((item) => item.id), ["first", "second"])
})

test("aggregate averages intensity to one decimal and counts entries", () => {
  const result = aggregateCalendarDay([
    entry("a", "2026-11-25", "POSITIVE", 4, "2026-11-25T08:00:00.000Z"),
    entry("b", "2026-11-25", "NEGATIVE", 8, "2026-11-25T20:00:00.000Z"),
  ])

  assert.equal(result.count, 2)
  assert.equal(result.averageIntensity, 6)
})

test("aggregate rounds a fractional mean to one decimal", () => {
  const result = aggregateCalendarDay([
    entry("a", "2026-11-25", "POSITIVE", 5, "2026-11-25T08:00:00.000Z"),
    entry("b", "2026-11-25", "POSITIVE", 6, "2026-11-25T09:00:00.000Z"),
    entry("c", "2026-11-25", "POSITIVE", 6, "2026-11-25T10:00:00.000Z"),
  ])

  assert.equal(result.averageIntensity, 5.7)
})

test("dominant category wins on frequency and the newest entry represents it", () => {
  const result = aggregateCalendarDay([
    entry("pos", "2026-11-25", "POSITIVE", 8, "2026-11-25T08:00:00.000Z"),
    entry("neg-older", "2026-11-25", "NEGATIVE", 2, "2026-11-25T12:00:00.000Z"),
    entry("neg-newer", "2026-11-25", "NEGATIVE", 4, "2026-11-25T20:00:00.000Z"),
  ])

  assert.equal(result.dominantCategory, "NEGATIVE")
  assert.equal(result.representativeEntry.id, "neg-newer")
})

test("a category-frequency tie goes to the newer entry's category", () => {
  const newerPositive = aggregateCalendarDay([
    entry("neg", "2026-11-25", "NEGATIVE", 2, "2026-11-25T08:00:00.000Z"),
    entry("pos", "2026-11-25", "POSITIVE", 8, "2026-11-25T20:00:00.000Z"),
  ])
  assert.equal(newerPositive.dominantCategory, "POSITIVE")
  assert.equal(newerPositive.representativeEntry.id, "pos")

  const newerNegative = aggregateCalendarDay([
    entry("pos", "2026-11-25", "POSITIVE", 8, "2026-11-25T08:00:00.000Z"),
    entry("neg", "2026-11-25", "NEGATIVE", 2, "2026-11-25T20:00:00.000Z"),
  ])
  assert.equal(newerNegative.dominantCategory, "NEGATIVE")
  assert.equal(newerNegative.representativeEntry.id, "neg")
})

test("identical createdAt values stay stable and do not throw", () => {
  const result = aggregateCalendarDay([
    entry("a", "2026-11-25", "POSITIVE", 4, "2026-11-25T12:00:00.000Z"),
    entry("b", "2026-11-25", "NEGATIVE", 8, "2026-11-25T12:00:00.000Z"),
  ])

  assert.equal(result.count, 2)
  assert.ok(result.representativeEntry)
})

test("aggregate returns entries newest-first without mutating the source group", () => {
  const group = [
    entry("older", "2026-11-25", "POSITIVE", 4, "2026-11-25T08:00:00.000Z"),
    entry("newer", "2026-11-25", "NEGATIVE", 8, "2026-11-25T20:00:00.000Z"),
  ]
  const snapshot = group.map((item) => item.id)

  const result = aggregateCalendarDay(group)

  assert.deepEqual(result.entries.map((item) => item.id), ["newer", "older"])
  assert.deepEqual(group.map((item) => item.id), snapshot)
})
