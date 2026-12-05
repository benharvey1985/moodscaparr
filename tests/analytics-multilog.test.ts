import test from "node:test"
import assert from "node:assert/strict"
import { buildAnalyticsStats } from "../lib/api/analytics"
import { computeStreak, getEntriesThisWeek } from "../lib/stats"

function makeEntry(
  id: string,
  localDate: string,
  category: "POSITIVE" | "NEUTRAL" | "NEGATIVE",
  intensity: number,
  moodIndex: number,
  createdAt: string
) {
  return {
    id,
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
    createdAt,
    updatedAt: createdAt,
  }
}

const now = new Date("2026-12-05T12:00:00.000Z")

const sameDay = [
  makeEntry("m1", "2026-12-05", "POSITIVE", 8, 1, "2026-12-05T08:00:00.000Z"),
  makeEntry("m2", "2026-12-05", "POSITIVE", 4, 1, "2026-12-05T20:00:00.000Z"),
]

test("two same-day logs count twice in totals, mood frequency, and average", () => {
  const stats = buildAnalyticsStats({ entries: sameDay, streak: { current: 1, longest: 1 } })

  assert.equal(stats.totalEntries, 2)
  assert.equal(stats.moodFrequency[0]?.count, 2)
  assert.equal(stats.avgMoodScore, 6)
})

test("two same-day logs are one streak day", () => {
  const streak = computeStreak(sameDay, "UTC", 2, now)

  assert.deepEqual(streak, { current: 1, longest: 1 })
})

test("entries this week counts logs, not distinct days", () => {
  assert.equal(getEntriesThisWeek(sameDay, "UTC", now), 2)
})

test("a second day keeps totals per log while the streak counts days", () => {
  const entries = [
    ...sameDay,
    makeEntry("m3", "2026-12-04", "NEUTRAL", 5, 0, "2026-12-04T09:00:00.000Z"),
  ]

  const stats = buildAnalyticsStats({ entries, streak: computeStreak(entries, "UTC", 2, now) })

  assert.equal(stats.totalEntries, 3)
  assert.deepEqual(computeStreak(entries, "UTC", 2, now), { current: 2, longest: 2 })
})
