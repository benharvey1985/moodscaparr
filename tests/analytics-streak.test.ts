import test from "node:test"
import assert from "node:assert/strict"
import { buildAnalyticsStats } from "../lib/api/analytics"

function makeEntry(
  localDate: string,
  category: "POSITIVE" | "NEUTRAL" | "NEGATIVE",
  intensity: number,
  moodIndex: number
) {
  return {
    id: `${localDate}-${category}-${moodIndex}`,
    userId: "user-1",
    category,
    moodIndex,
    intensity,
    localDate,
    date: `${localDate}T12:00:00.000Z`,
    activities: [],
    weather: null,
    sleepHours: null,
    sleepQuality: null,
    energyLevel: null,
    stressLevel: null,
    reflection1: null,
    reflection2: null,
    reflection3: null,
    reflection4: null,
    createdAt: `${localDate}T12:00:00.000Z`,
    updatedAt: `${localDate}T12:00:00.000Z`,
  }
}

test("a 40-day streak survives a 7-entry range payload", () => {
  const entries = Array.from({ length: 7 }, (_, index) =>
    makeEntry(`2026-01-${String(7 - index).padStart(2, "0")}`, "POSITIVE", 7, 1)
  )

  const stats = buildAnalyticsStats({ entries, streak: { current: 40, longest: 40 } })

  assert.equal(stats.totalEntries, 7)
  assert.equal(stats.currentStreak, 40)
  assert.equal(stats.longestStreak, 40)
})

test("an empty range payload yields null best/worst days and a zero streak", () => {
  const stats = buildAnalyticsStats({ entries: [], streak: { current: 0, longest: 0 } })

  assert.equal(stats.bestDay, null)
  assert.equal(stats.worstDay, null)
  assert.equal(stats.avgMoodScore, 0)
  assert.deepEqual(stats.moodFrequency, [])
})

test("best day prefers the highest polar score and worst day the lowest", () => {
  const entries = [
    makeEntry("2026-01-03", "NEUTRAL", 5, 0),
    makeEntry("2026-01-02", "NEGATIVE", 8, 0),
    makeEntry("2026-01-01", "POSITIVE", 9, 0),
  ]

  const stats = buildAnalyticsStats({ entries, streak: { current: 3, longest: 3 } })

  assert.equal(stats.bestDay?.date, "2026-01-01")
  assert.equal(stats.bestDay?.mood.label, "Ecstatic")
  assert.equal(stats.worstDay?.date, "2026-01-02")
  assert.equal(stats.worstDay?.mood.label, "Sad")
})
