import { MOODS, type MoodEntry } from "@/types/mood"
import { getAverageMoodScore, getMoodBalance } from "@/lib/stats"

export type AnalyticsRange = "7d" | "30d" | "90d" | "all"

export function analyticsDateFilter(rangeStart: string | null) {
  if (!rangeStart) return {}

  const utcStart = new Date(`${rangeStart}T00:00:00.000Z`)
  return {
    OR: [
      { localDate: { gte: rangeStart } },
      { localDate: null, date: { gte: utcStart } },
    ],
  }
}

export interface AnalyticsMood {
  emoji: string
  label: string
}

export interface AnalyticsDay {
  date: string
  mood: AnalyticsMood
}

export interface AnalyticsStats {
  totalEntries: number
  avgMoodScore: number
  currentStreak: number
  longestStreak: number
  bestDay: AnalyticsDay | null
  worstDay: AnalyticsDay | null
  moodBalance: { positive: number; neutral: number; negative: number }
  moodFrequency: Array<{ label: string; emoji: string; count: number }>
  avgEnergy: number | null
  avgStress: number | null
  avgSleepHours: number | null
  metricCounts: {
    energy: number
    stress: number
    sleep: number
  }
}

export interface AnalyticsResponse {
  entries: MoodEntry[]
  stats: AnalyticsStats
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
}

function scoreEntry(entry: { category: string; intensity: number }): number {
  if (entry.category === "POSITIVE") return entry.intensity
  if (entry.category === "NEGATIVE") return -entry.intensity
  return 0
}

/**
 * Pure composition of the range-filtered entries and the whole-history streak.
 * The streak is supplied by the caller so it is never narrowed by the range filter.
 */
export function buildAnalyticsStats(input: {
  entries: MoodEntry[]
  streak: { current: number; longest: number }
}): AnalyticsStats {
  const { entries, streak } = input

  const freqMap = new Map<string, { label: string; emoji: string; count: number }>()
  for (const entry of entries) {
    const mood = MOODS[entry.category]?.[entry.moodIndex]
    if (!mood) continue
    const key = `${entry.category}-${entry.moodIndex}`
    const existing = freqMap.get(key)
    if (existing) existing.count++
    else freqMap.set(key, { label: mood.label, emoji: mood.emoji, count: 1 })
  }
  const moodFrequency = Array.from(freqMap.values()).sort((a, b) => b.count - a.count)

  const energyValues = entries.flatMap((entry) => entry.energyLevel === null ? [] : [entry.energyLevel])
  const stressValues = entries.flatMap((entry) => entry.stressLevel === null ? [] : [entry.stressLevel])
  const sleepValues = entries.flatMap((entry) => entry.sleepHours === null ? [] : [entry.sleepHours])

  let bestDay: AnalyticsDay | null = null
  let worstDay: AnalyticsDay | null = null

  if (entries.length > 0) {
    let bestScore = -Infinity
    let worstScore = Infinity
    for (const entry of entries) {
      const score = scoreEntry(entry)
      const mood = MOODS[entry.category]?.[entry.moodIndex]
      if (!mood) continue

      if (score > bestScore) {
        bestScore = score
        bestDay = { date: entry.localDate, mood }
      }
      if (score < worstScore) {
        worstScore = score
        worstDay = { date: entry.localDate, mood }
      }
    }
  }

  return {
    totalEntries: entries.length,
    avgMoodScore: getAverageMoodScore(entries),
    currentStreak: streak.current,
    longestStreak: streak.longest,
    bestDay,
    worstDay,
    moodBalance: getMoodBalance(entries),
    moodFrequency,
    avgEnergy: average(energyValues),
    avgStress: average(stressValues),
    avgSleepHours: average(sleepValues),
    metricCounts: {
      energy: energyValues.length,
      stress: stressValues.length,
      sleep: sleepValues.length,
    },
  }
}

export async function fetchAnalytics(range: AnalyticsRange = "30d"): Promise<AnalyticsResponse> {
  const params = new URLSearchParams({ range })
  const response = await fetch(`/api/analytics?${params.toString()}`, { credentials: "include" })
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new Error(payload?.error || "Failed to fetch analytics")
  }
  return response.json()
}
