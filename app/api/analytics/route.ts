import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { computeStreak } from "@/lib/stats"
import { dateRangeStart, isValidTimeZone } from "@/lib/dates"
import { serializeMoodEntry } from "@/lib/mood-validation"
import { analyticsDateFilter, buildAnalyticsStats } from "@/lib/api/analytics"

const RANGES = new Set(["7d", "30d", "90d", "all"])

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const range = request.nextUrl.searchParams.get("range") || "30d"
  if (!RANGES.has(range)) {
    return NextResponse.json({ error: "Invalid analytics range" }, { status: 400 })
  }

  const profile = await prisma.userProfile.findUnique({
    where: { id: session.user.id },
    select: { timezone: true },
  })
  const timezone = isValidTimeZone(profile?.timezone) ? profile.timezone : "UTC"
  const rangeStart = range === "all" ? null : dateRangeStart(range, timezone)

  const records = await prisma.moodEntry.findMany({
    where: {
      userId: session.user.id,
      ...analyticsDateFilter(rangeStart),
    },
    orderBy: [{ localDate: "desc" }, { date: "desc" }],
  })
  const entries = records.map(serializeMoodEntry)

  // Streak reflects the whole history, not the selected range.
  const streakRows = await prisma.moodEntry.findMany({
    where: { userId: session.user.id },
    select: { localDate: true, date: true },
  })
  const streak = computeStreak(streakRows, timezone)

  return NextResponse.json({
    entries,
    stats: buildAnalyticsStats({ entries, streak }),
  })
}
