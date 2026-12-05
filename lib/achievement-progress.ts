export interface AchievementAggregate {
  totalEntries: number
  distinctDays: number
  distinctMoods: number
  distinctWeathers: number
  maxActivities: number
  totalReflections: number
  hasEarly: boolean
  hasNight: boolean
}

export interface AchievementStreak {
  current: number
  longest: number
}

/**
 * Entry-count milestones count distinct logged days, not rows, so multiple
 * logs in one day cannot farm them. Streak and reflection progress keep their
 * existing semantics.
 */
export function buildAchievementProgress(
  aggregate: AchievementAggregate,
  streak: AchievementStreak
): Record<string, number> {
  return {
    "first-entry": aggregate.distinctDays,
    "double-digits": aggregate.distinctDays,
    "half-century": aggregate.distinctDays,
    century: aggregate.distinctDays,
    "week-warrior": streak.current,
    "month-master": streak.current,
    bimonthly: streak.current,
    endurance: streak.longest,
    "mood-explorer": aggregate.distinctMoods,
    "weather-watcher": aggregate.distinctWeathers,
    "activity-diver": aggregate.maxActivities >= 5 ? 1 : 0,
    "reflection-king": aggregate.totalReflections,
    "early-bird": aggregate.hasEarly ? 1 : 0,
    "night-owl": aggregate.hasNight ? 1 : 0,
  }
}
