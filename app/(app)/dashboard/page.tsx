"use client"

import { useEffect, useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { useMoodEntries } from "@/hooks/use-mood-entry"
import { useStats } from "@/hooks/use-streak"
import { useProfile } from "@/hooks/use-profile"
import { isValidTimeZone, todayInTimeZone } from "@/lib/dates"
import { ErrorBoundary } from "@/components/ui/error-boundary"
import { QuickLog } from "@/components/quick-log"
import { EntryCard } from "@/components/entry-card"
import { DeleteDialog } from "@/components/delete-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MOODS, type MoodCategory, type MoodEntry } from "@/types/mood"
import { Activity, Brain, CalendarDays, Flame, Heart, Loader2, Plus, RefreshCw } from "lucide-react"
import Link from "next/link"
import { OnboardingTour } from "@/components/onboarding/onboarding-tour"
import { PageShell } from "@/components/page-shell"

function moodScoreColor(score: number | undefined) {
  if (score === undefined) return "text-muted-foreground"
  if (score >= 6) return "text-mood-positive-medium"
  if (score <= 4) return "text-mood-negative-medium"
  return "text-muted-foreground"
}

function DashboardContent() {
  const router = useRouter()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [showTour, setShowTour] = useState(false)

  const { data: entries, isLoading, isError, error, refetch } = useMoodEntries()
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    error: statsErrorMessage,
    refetch: refetchStats,
  } = useStats()
  const profile = useProfile()
  const timezone = profile.data?.profile?.timezone ?? "UTC"
  const validTimezone = isValidTimeZone(timezone)

  useEffect(() => {
    fetch("/api/user/onboarding-complete")
      .then((response) => response.json())
      .then((data) => { if (!data.onboardingComplete) setShowTour(true) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (error) console.error("Failed to load entries", error)
  }, [error])

  useEffect(() => {
    if (statsErrorMessage) console.error("Failed to load stats", statsErrorMessage)
  }, [statsErrorMessage])

  const greeting = useMemo(() => {
    const hour = Number.parseInt(
      new Intl.DateTimeFormat("en-US", {
        timeZone: validTimezone ? timezone : "UTC",
        hour: "numeric",
        hourCycle: "h23",
      }).format(new Date()),
      10
    )
    if (hour < 12) return "Good morning"
    if (hour < 18) return "Good afternoon"
    return "Good evening"
  }, [timezone, validTimezone])

  const firstName = profile.data?.user.name?.trim().split(/\s+/)[0]
  const today = validTimezone ? todayInTimeZone(timezone) : null
  const todayEntries = today ? (entries ?? []).filter((entry) => entry.localDate === today) : []
  const latestToday = todayEntries.reduce<MoodEntry | undefined>(
    (latest, entry) => (!latest || entry.createdAt > latest.createdAt ? entry : latest),
    undefined
  )
  const todayMood = latestToday ? MOODS[latestToday.category as MoodCategory]?.[latestToday.moodIndex] : null
  const todayCount = todayEntries.length
  const recentEntries = entries?.slice(0, 5) ?? []

  function renderKpi(value: React.ReactNode) {
    if (statsLoading) return <Loader2 className="mx-auto size-4 animate-spin" />
    if (statsError) return <span className="text-base text-muted-foreground">Unavailable</span>
    return value
  }

  return (
    <PageShell
      maxWidth="5xl"
      title={`${greeting}${firstName ? `, ${firstName}` : ""}`}
      description={
        <span className="flex flex-wrap items-center gap-2">
          {profile.isError ? (
            <span className="text-sm text-destructive">
              Couldn&apos;t load your local date. <button type="button" onClick={() => profile.refetch()} className="underline">Retry</button>
            </span>
          ) : !validTimezone ? (
            <span className="text-sm text-destructive">Saved timezone is invalid. Update it in profile settings.</span>
          ) : profile.isLoading ? (
            <span className="text-sm text-muted-foreground">Loading today&apos;s status...</span>
          ) : isError ? (
            <span className="text-sm text-destructive">Couldn&apos;t load today&apos;s entry.</span>
          ) : isLoading ? (
            <span className="text-sm text-muted-foreground">Checking today&apos;s entry...</span>
          ) : latestToday && todayCount > 1 ? (
            <>
              <span className="text-xl" aria-hidden="true">{todayMood?.emoji}</span>
              <span className="text-sm text-muted-foreground">{todayMood?.label} &middot; {todayCount} logs today</span>
            </>
          ) : latestToday ? (
            <>
              <span className="text-xl" aria-hidden="true">{todayMood?.emoji}</span>
              <span className="text-sm text-muted-foreground">{todayMood?.label} &middot; You&apos;ve logged today!</span>
            </>
          ) : (
            <span className="text-sm text-muted-foreground">No entry yet today</span>
          )}
        </span>
      }
    >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card size="sm">
            <CardContent className="flex flex-col items-center gap-1 py-4 text-center">
              <Activity className="size-5 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs text-muted-foreground">Total Entries</span>
              <span className="text-lg font-semibold tabular-nums text-foreground">{renderKpi(stats?.totalEntries ?? "—")}</span>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex flex-col items-center gap-1 py-4 text-center">
              <Brain className="size-5 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs text-muted-foreground">Avg Mood Score</span>
              <span className={`text-lg font-semibold tabular-nums ${moodScoreColor(stats?.avgMoodScore)}`}>{renderKpi(stats ? `${stats.avgMoodScore}/10` : "—")}</span>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex flex-col items-center gap-1 py-4 text-center">
              <Flame className="size-5 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs text-muted-foreground">Current Streak</span>
              <span className="text-lg font-semibold tabular-nums text-foreground">{renderKpi(stats ? `${stats.currentStreak} days` : "—")}</span>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex flex-col items-center gap-1 py-4 text-center">
              <CalendarDays className="size-5 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs text-muted-foreground">Entries This Week</span>
              <span className="text-lg font-semibold tabular-nums text-foreground">{renderKpi(stats?.entriesThisWeek ?? "—")}</span>
            </CardContent>
          </Card>
        </div>

        {statsError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 p-4">
            <p className="text-sm text-destructive">Something went wrong. Try again.</p>
            <Button variant="outline" size="sm" onClick={() => refetchStats()}>Retry stats</Button>
          </div>
        )}

        {!statsLoading && !statsError && stats && (
          <Card>
            <CardContent className="space-y-2 py-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Streak Goal</span>
                <span className="text-muted-foreground">{stats.currentStreak}/{stats.streakGoal} days</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-mood-positive-medium to-mood-positive-dark transition-all duration-300 motion-reduce:transition-none"
                  style={{ width: `${Math.min((stats.currentStreak / stats.streakGoal) * 100, 100)}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {stats.currentStreak >= stats.streakGoal
                  ? "Goal reached!"
                  : `${stats.streakGoal - stats.currentStreak} more day(s) to reach your goal!`}
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Quick Log</CardTitle></CardHeader>
          <CardContent><QuickLog /></CardContent>
        </Card>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Recent Entries</h3>
            <Button variant="ghost" size="sm" onClick={() => refetch()}><RefreshCw className="mr-1 size-3.5" />Refresh</Button>
          </div>

          {isLoading && <div className="flex items-center justify-center py-12"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>}

          {isError && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center">
              <p className="text-sm font-medium text-destructive">Couldn&apos;t load entries</p>
              <p className="mt-1 text-xs text-muted-foreground">Something went wrong. Try again.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Try Again</Button>
            </div>
          )}

          {!isLoading && !isError && recentEntries.length === 0 && (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-muted"><Heart className="size-7 text-muted-foreground" /></div>
              <h3 className="text-lg font-semibold">Log your first mood!</h3>
              <p className="mt-1 text-sm text-muted-foreground">Start tracking your mood journey today.</p>
              <Button className="mt-4" render={<Link href="/wizard" />}>
                <Plus className="size-4" aria-hidden="true" />Log your mood
              </Button>
            </div>
          )}

          {!isLoading && !isError && recentEntries.length > 0 && (
            <div className="space-y-2">
              {recentEntries.map((entry) => (
                <EntryCard key={entry.id} entry={entry} onEdit={(id) => router.push(`/wizard?id=${id}`)} onDelete={(id) => setDeleteTarget(id)} />
              ))}
            </div>
          )}
        </div>

        <DeleteDialog entryId={deleteTarget} open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }} />
        <OnboardingTour isOpen={showTour} onComplete={() => setShowTour(false)} onSkip={() => setShowTour(false)} />
    </PageShell>
  )
}

export default function DashboardPage() {
  return <ErrorBoundary><DashboardContent /></ErrorBoundary>
}
