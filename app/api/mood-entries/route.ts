import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { checkAndUnlockAchievementsSafely } from "@/lib/achievements"
import { rateLimit } from "@/lib/rate-limit"
import {
  createMoodEntrySchema,
  moodEntryWriteData,
  serializeMoodEntry,
} from "@/lib/mood-validation"

const createLimiter = rateLimit({ interval: 60000, max: 60 })

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const entries = await prisma.moodEntry.findMany({
    where: { userId: session.user.id },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 50,
  })

  return NextResponse.json(entries.map(serializeMoodEntry))
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const userId = session.user.id
  const rate = await createLimiter.check(`mood:${userId}`)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests", retryIn: rate.resetIn },
      { status: 429 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const parsed = createMoodEntrySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const entry = await prisma.moodEntry.create({
    data: {
      ...moodEntryWriteData(parsed.data),
      userId,
    },
  })

  const newlyUnlocked = await checkAndUnlockAchievementsSafely(userId)

  return NextResponse.json(
    {
      ...serializeMoodEntry(entry),
      newlyUnlocked,
    },
    { status: 201 }
  )
}
