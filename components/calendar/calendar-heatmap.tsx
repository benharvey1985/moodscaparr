"use client"

import { useMemo } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { formatLocalDate, todayInTimeZone } from "@/lib/dates"
import { MOODS, type MoodCategory, type MoodEntry } from "@/types/mood"
import { aggregateCalendarDay, getCalendarDays, groupEntriesByLocalDate, type CalendarDayAggregate } from "@/components/calendar/calendar-data"

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const CATEGORY_LABELS: Record<MoodCategory, string> = {
  POSITIVE: "Positive",
  NEUTRAL: "Neutral",
  NEGATIVE: "Negative",
}

const CELL_COLORS: Record<MoodCategory, { light: string; medium: string; dark: string }> = {
  POSITIVE: {
    light: "bg-mood-positive-light",
    medium: "bg-mood-positive-medium",
    dark: "bg-mood-positive-dark",
  },
  NEUTRAL: {
    light: "bg-mood-neutral-light",
    medium: "bg-mood-neutral-medium",
    dark: "bg-mood-neutral-dark",
  },
  NEGATIVE: {
    light: "bg-mood-negative-light",
    medium: "bg-mood-negative-medium",
    dark: "bg-mood-negative-dark",
  },
}

function getCellColor(aggregate: CalendarDayAggregate<MoodEntry> | null): string {
  if (!aggregate) return "bg-muted/50"
  const shade =
    aggregate.averageIntensity <= 3 ? "light" : aggregate.averageIntensity <= 7 ? "medium" : "dark"
  return CELL_COLORS[aggregate.dominantCategory][shade]
}

function getDayLabel(aggregate: CalendarDayAggregate<MoodEntry> | null, date: string): string {
  const formattedDate = formatLocalDate(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
  if (!aggregate) return `${formattedDate}. No entry. Log mood for this date.`

  const representative = aggregate.representativeEntry
  const mood = MOODS[representative.category]?.[representative.moodIndex]

  if (aggregate.count === 1) {
    return `${formattedDate}. 1 entry. ${mood?.label ?? "Unknown mood"}, ${CATEGORY_LABELS[representative.category]}, intensity ${representative.intensity} out of 10. View entry details.`
  }

  return `${formattedDate}. ${aggregate.count} entries. Average intensity ${aggregate.averageIntensity} out of 10. Dominant mood ${mood?.label ?? "Unknown mood"}. View entries.`
}

interface CalendarHeatmapProps {
  entries: MoodEntry[]
  month: string
  timezone: string
  onDayClick: (entries: MoodEntry[], date: string) => void
}

export function CalendarHeatmap({
  entries,
  month,
  timezone,
  onDayClick,
}: CalendarHeatmapProps) {
  const days = useMemo(() => getCalendarDays(month), [month])
  const dayEntries = useMemo(() => groupEntriesByLocalDate(entries), [entries])
  const today = todayInTimeZone(timezone)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map((day) => (
          <div key={day} className="py-1 text-center text-xs font-medium text-muted-foreground">
            <span className="hidden sm:inline">{day}</span>
            <span className="sm:hidden" aria-hidden="true">{day[0]}</span>
            <span className="sr-only sm:hidden">{day}</span>
          </div>
        ))}

        {days.map((day) => {
          if (!day.isCurrentMonth) return <div key={day.date} aria-hidden="true" />

          const items = dayEntries.get(day.date) ?? []
          const aggregate = items.length ? aggregateCalendarDay(items) : null
          const mood = aggregate
            ? MOODS[aggregate.representativeEntry.category]?.[aggregate.representativeEntry.moodIndex]
            : undefined
          const label = getDayLabel(aggregate, day.date)
          const textColor = aggregate
            ? aggregate.averageIntensity <= 3 ? "text-mood-on-light" : "text-mood-on-dark"
            : "text-muted-foreground"

          return (
            <Button
              key={day.date}
              type="button"
              variant="ghost"
              className={cn(
                "relative h-auto min-h-11 w-full min-w-0 flex-col gap-0.5 rounded-md px-0 py-1 hover:bg-transparent",
                getCellColor(aggregate),
                textColor,
                day.date === today && "ring-2 ring-primary ring-offset-1",
                aggregate && "hover:opacity-80"
              )}
              aria-label={label}
              title={label}
              onClick={() => onDayClick(items, day.date)}
            >
              <span className="tabular-nums">{day.dayOfMonth}</span>
              {mood && <span className="text-caption leading-none" aria-hidden="true">{mood.emoji}</span>}
              {aggregate && aggregate.count > 1 && (
                <span
                  aria-hidden="true"
                  className="absolute right-0.5 top-0.5 rounded-full bg-background/80 px-1 text-caption leading-none text-foreground ring-1 ring-border"
                >
                  {aggregate.count}
                </span>
              )}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
