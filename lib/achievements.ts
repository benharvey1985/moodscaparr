import "server-only"
import { prisma } from "@/lib/prisma"
import { computeStreak } from "@/lib/stats"
import {
  ACHIEVEMENT_DEFINITIONS,
  type UserAchievement,
} from "@/types/achievements"

export async function getUserAchievements(userId: string): Promise<UserAchievement[]> {
  const records = await prisma.achievement.findMany({ where: { userId } })

  return ACHIEVEMENT_DEFINITIONS.map((definition) => {
    const record = records.find((item) => item.badgeId === definition.id)
    return {
      id: record?.id ?? "",
      badgeId: definition.id,
      unlockedAt: (record?.unlockedAt ?? new Date(0)).toISOString(),
      progress: record?.progress ?? 0,
      maxProgress: definition.maxProgress,
      definition,
      isUnlocked: (record?.progress ?? 0) >= definition.maxProgress,
    }
  })
}

interface AchievementAggregate {
  totalEntries: number
  distinctMoods: number
  distinctWeathers: number
  maxActivities: number
  totalReflections: number
  hasEarly: boolean
  hasNight: boolean
}

export interface AchievementCheckResult {
  badgeId: string
  progress: number
  isNewlyUnlocked: boolean
}

export async function checkAndUnlockAchievements(
  userId: string
): Promise<AchievementCheckResult[]> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mood-entry:${userId}`}))`

    const [existing, streakRows, profile] = await Promise.all([
      tx.achievement.findMany({ where: { userId } }),
      tx.moodEntry.findMany({
        where: { userId },
        select: { localDate: true, date: true },
      }),
      tx.userProfile.findUnique({
        where: { id: userId },
        select: { timezone: true },
      }),
    ])

    const timezone = profile?.timezone ?? "UTC"

    // createdAt is timestamp(3) WITHOUT time zone, so reinterpret the stored UTC
    // wall-clock as UTC first, then convert to the profile timezone. A single
    // "AT TIME ZONE ${timezone}" would treat the UTC value as local and skew hours.
    const aggregateRows = await tx.$queryRaw<AchievementAggregate[]>`
      SELECT
        COALESCE(COUNT(*), 0)::int AS "totalEntries",
        COALESCE(COUNT(DISTINCT ("category", "moodIndex")), 0)::int AS "distinctMoods",
        COALESCE(COUNT(DISTINCT "weather"), 0)::int AS "distinctWeathers",
        COALESCE(MAX(cardinality("activities")), 0)::int AS "maxActivities",
        COALESCE(
          COUNT("reflection1") + COUNT("reflection2") + COUNT("reflection3") + COUNT("reflection4"),
          0
        )::int AS "totalReflections",
        COALESCE(
          BOOL_OR(EXTRACT(HOUR FROM ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone}) < 9),
          false
        ) AS "hasEarly",
        COALESCE(
          BOOL_OR(EXTRACT(HOUR FROM ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone}) >= 22),
          false
        ) AS "hasNight"
      FROM "MoodEntry"
      WHERE "userId" = ${userId}
    `

    const aggregate = aggregateRows[0] ?? {
      totalEntries: 0,
      distinctMoods: 0,
      distinctWeathers: 0,
      maxActivities: 0,
      totalReflections: 0,
      hasEarly: false,
      hasNight: false,
    }

    const streak = computeStreak(streakRows, timezone)

    const progressByBadge: Record<string, number> = {
      "first-entry": aggregate.totalEntries,
      "double-digits": aggregate.totalEntries,
      "half-century": aggregate.totalEntries,
      century: aggregate.totalEntries,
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

    const newlyUnlocked: AchievementCheckResult[] = []
    const unlockedAt = new Date()

    for (const definition of ACHIEVEMENT_DEFINITIONS) {
      const record = existing.find((item) => item.badgeId === definition.id)
      const computed = Math.min(progressByBadge[definition.id] ?? 0, definition.maxProgress)
      const progress = Math.max(record?.progress ?? 0, computed)
      const wasUnlocked = (record?.progress ?? 0) >= definition.maxProgress
      const isUnlocked = progress >= definition.maxProgress

      if (!record) {
        await tx.achievement.create({
          data: {
            userId,
            badgeId: definition.id,
            progress,
            maxProgress: definition.maxProgress,
            ...(isUnlocked ? { unlockedAt } : {}),
          },
        })
      } else if (progress !== record.progress || record.maxProgress !== definition.maxProgress || (!wasUnlocked && isUnlocked)) {
        await tx.achievement.update({
          where: { userId_badgeId: { userId, badgeId: definition.id } },
          data: {
            progress,
            maxProgress: definition.maxProgress,
            ...(!wasUnlocked && isUnlocked ? { unlockedAt } : {}),
          },
        })
      }

      if (isUnlocked && !wasUnlocked) {
        newlyUnlocked.push({
          badgeId: definition.id,
          progress,
          isNewlyUnlocked: true,
        })
      }
    }

    return newlyUnlocked
  })
}

/** Achievement bookkeeping must never make an already-committed mood write fail. */
export async function checkAndUnlockAchievementsSafely(
  userId: string
): Promise<AchievementCheckResult[]> {
  try {
    return await checkAndUnlockAchievements(userId)
  } catch (error) {
    console.error("Achievement check failed after mood write", { userId, error })
    return []
  }
}
