import test from "node:test"
import assert from "node:assert/strict"
import { buildAchievementProgress, type AchievementAggregate } from "../lib/achievement-progress"

const base: AchievementAggregate = {
  totalEntries: 0,
  distinctDays: 0,
  distinctMoods: 0,
  distinctWeathers: 0,
  maxActivities: 0,
  totalReflections: 0,
  hasEarly: false,
  hasNight: false,
}

test("entry milestones count distinct days, not rows", () => {
  const progress = buildAchievementProgress(
    { ...base, totalEntries: 25, distinctDays: 1 },
    { current: 1, longest: 1 }
  )
  assert.equal(progress["first-entry"], 1)
  assert.equal(progress["double-digits"], 1)
  assert.equal(progress["half-century"], 1)
  assert.equal(progress.century, 1)
})

test("ten distinct days unlock the double-digits threshold", () => {
  const progress = buildAchievementProgress(
    { ...base, totalEntries: 30, distinctDays: 10 },
    { current: 3, longest: 4 }
  )
  assert.equal(progress["double-digits"], 10)
  assert.equal(progress["week-warrior"], 3)
  assert.equal(progress.endurance, 4)
})

test("exploration and reflection progress keep their existing semantics", () => {
  const progress = buildAchievementProgress(
    {
      ...base,
      distinctMoods: 12,
      distinctWeathers: 4,
      maxActivities: 5,
      totalReflections: 20,
      hasEarly: true,
    },
    { current: 0, longest: 0 }
  )
  assert.equal(progress["mood-explorer"], 12)
  assert.equal(progress["weather-watcher"], 4)
  assert.equal(progress["activity-diver"], 1)
  assert.equal(progress["reflection-king"], 20)
  assert.equal(progress["early-bird"], 1)
})
