"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { AlertCircle, Heart, Loader2 } from "lucide-react"
import { ErrorBoundary } from "@/components/ui/error-boundary"
import { PageShell } from "@/components/page-shell"
import { CalendarHeatmap } from "@/components/calendar/calendar-heatmap"
import { MonthNavigation, monthLabel } from "@/components/calendar/month-navigation"
import { MonthStats } from "@/components/calendar/month-stats"
import { ColorLegend } from "@/components/calendar/color-legend"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { fetchCalendarEntries } from "@/lib/api/calendar"
import { EntryDetailDialog } from "@/components/history/entry-detail-dialog"
import { DayEntriesDialog } from "@/components/calendar/day-entries-dialog"
import { useProfile } from "@/hooks/use-profile"
import { formatLocalDate, todayInTimeZone } from "@/lib/dates"
import type { MoodEntry } from "@/types/mood"

function CalendarContent() {
  const router = useRouter()
  const { data: profile, isPending: profilePending, isError: profileError, refetch: refetchProfile } = useProfile()
  const timezone = profile?.profile?.timezone ?? "UTC"
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const currentMonth = selectedMonth ?? (profile ? todayInTimeZone(timezone).slice(0, 7) : "")
  const [selectedEntry, setSelectedEntry] = useState<MoodEntry | null>(null)
  const [selectedDay, setSelectedDay] = useState<{ date: string; entries: MoodEntry[] } | null>(null)
  const [logDate, setLogDate] = useState<string | null>(null)

  const {
    data,
    isPending,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["calendar", currentMonth],
    queryFn: ({ signal }) => fetchCalendarEntries(currentMonth, signal),
    enabled: Boolean(currentMonth),
  })

  function handleMonthChange(month: string) {
    setSelectedEntry(null)
    setSelectedDay(null)
    setLogDate(null)
    setSelectedMonth(month)
  }

  function handleDayClick(dayEntries: MoodEntry[], date: string) {
    if (dayEntries.length) setSelectedDay({ date, entries: dayEntries })
    else setLogDate(date)
  }

  useEffect(() => {
    if (error) console.error("Failed to load calendar", error)
  }, [error])

  const loadedCurrentMonth = Boolean(data && data.month === currentMonth && !isFetching && !isError)

  return (
    <PageShell
      maxWidth="5xl"
      title="Calendar"
      description="Opens on the current month in your profile timezone. Select an empty day to log for that date."
    >
      {profilePending && (
        <div className="flex min-h-64 items-center justify-center" role="status">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
          <span className="sr-only">Loading calendar profile</span>
        </div>
      )}

      {profileError && (
        <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 size-6 text-destructive" />
          <p className="font-medium text-destructive">Couldn&apos;t load calendar settings</p>
          <p className="mt-1 text-sm text-muted-foreground">Your profile timezone is needed to choose the correct month.</p>
          <Button className="mt-4 min-h-11" onClick={() => refetchProfile()}>Try Again</Button>
        </div>
      )}

      {!profilePending && !profileError && (
        <>
          <MonthNavigation month={currentMonth} onMonthChange={handleMonthChange} />

          {(isPending || isFetching) && !isError && (
            <div
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed py-16 text-sm text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              <Loader2 className="size-5 animate-spin" />
              Loading {monthLabel(currentMonth)}...
            </div>
          )}

          {isError && (
            <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center">
              <AlertCircle className="mx-auto mb-3 size-6 text-destructive" />
              <p className="font-medium text-destructive">Couldn&apos;t load {monthLabel(currentMonth)}</p>
              <p className="mt-1 text-sm text-muted-foreground">Something went wrong. Try again.</p>
              <Button
                variant="outline"
                className="mt-4 min-h-11"
                disabled={isFetching}
                onClick={() => refetch()}
              >
                {isFetching && <Loader2 className="size-4 animate-spin" />}
                Try Again
              </Button>
            </div>
          )}

          {loadedCurrentMonth && data && data.firstEntryDate === null && (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-muted">
                <Heart className="size-7 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold">Start tracking to see your calendar!</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Log your first mood entry to see your mood calendar heatmap.
              </p>
              <Button className="mt-4 min-h-11" onClick={() => router.push("/wizard")}>
                Log Your First Mood
              </Button>
            </div>
          )}

          {loadedCurrentMonth && data && (
            <>
              <MonthStats entries={data.entries} />
              <ColorLegend />
              <CalendarHeatmap
                entries={data.entries}
                month={currentMonth}
                timezone={timezone}
                onDayClick={handleDayClick}
              />
            </>
          )}
        </>
      )}

      <EntryDetailDialog
        entry={selectedEntry}
        open={!!selectedEntry}
        onOpenChange={(open) => {
          if (!open) setSelectedEntry(null)
        }}
      />

      <DayEntriesDialog
        date={selectedDay?.date ?? null}
        entries={selectedDay?.entries ?? []}
        open={!!selectedDay}
        onOpenChange={(open) => {
          if (!open) setSelectedDay(null)
        }}
        onOpenEntry={(entry) => {
          setSelectedDay(null)
          setSelectedEntry(entry)
        }}
      />

      <Dialog open={!!logDate} onOpenChange={(open) => {
        if (!open) setLogDate(null)
      }}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Log this day?</DialogTitle>
            <DialogDescription>
              {logDate
                ? formatLocalDate(logDate, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setLogDate(null)}>Cancel</Button>
            <Button
              className="min-h-11"
              onClick={() => {
                if (!logDate) return
                router.push(`/wizard?date=${encodeURIComponent(logDate)}`)
              }}
            >
              Log for This Date
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}

export default function CalendarPage() {
  return (
    <ErrorBoundary>
      <CalendarContent />
    </ErrorBoundary>
  )
}
