import { dayOfWeekIndex, isValidDateOnly } from "@/lib/dates"

export interface CalendarDay {
  date: string
  dayOfMonth: number
  isCurrentMonth: boolean
}

export function shiftCalendarMonth(month: string, offset: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) return month

  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1 + offset
  const shifted = new Date(Date.UTC(year, monthIndex, 1))
  return shifted.toISOString().slice(0, 7)
}

export function getCalendarDays(month: string): CalendarDay[] {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) return []

  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  const firstDate = `${month}-01`
  const leadingDays = dayOfWeekIndex(firstDate)
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const cellCount = Math.ceil((leadingDays + daysInMonth) / 7) * 7

  return Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(Date.UTC(year, monthIndex, index - leadingDays + 1))
    const dateOnly = date.toISOString().slice(0, 10)
    return {
      date: dateOnly,
      dayOfMonth: date.getUTCDate(),
      isCurrentMonth: dateOnly.startsWith(`${month}-`),
    }
  })
}

export interface CalendarDayAggregate<T> {
  count: number
  averageIntensity: number
  dominantCategory: "POSITIVE" | "NEUTRAL" | "NEGATIVE"
  representativeEntry: T
  entries: T[]
}

export function groupEntriesByLocalDate<T extends { localDate: string | null }>(
  entries: T[]
): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const entry of entries) {
    if (!isValidDateOnly(entry.localDate)) continue
    const day = groups.get(entry.localDate)
    if (day) day.push(entry)
    else groups.set(entry.localDate, [entry])
  }
  return groups
}

type AggregateInput = {
  category: "POSITIVE" | "NEUTRAL" | "NEGATIVE"
  intensity: number
  createdAt: string
}

function createdAtMs(value: string): number {
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : 0
}

export function aggregateCalendarDay<T extends AggregateInput>(
  entries: T[]
): CalendarDayAggregate<T> {
  const sorted = [...entries].sort(
    (a, b) => createdAtMs(b.createdAt) - createdAtMs(a.createdAt)
  )

  const counts: Record<AggregateInput["category"], number> = {
    POSITIVE: 0,
    NEUTRAL: 0,
    NEGATIVE: 0,
  }

  let intensityTotal = 0
  for (const entry of sorted) {
    counts[entry.category] += 1
    intensityTotal += entry.intensity
  }

  let dominantCategory: AggregateInput["category"] = sorted[0].category
  for (const entry of sorted) {
    if (counts[entry.category] > counts[dominantCategory]) {
      dominantCategory = entry.category
    }
  }

  const representativeEntry = sorted.find((entry) => entry.category === dominantCategory) ?? sorted[0]

  return {
    count: sorted.length,
    averageIntensity: Math.round((intensityTotal / sorted.length) * 10) / 10,
    dominantCategory,
    representativeEntry,
    entries: sorted,
  }
}
