import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { checkAndUnlockAchievementsSafely } from "@/lib/achievements"
import { isUniqueViolation } from "@/lib/prisma-errors"
import { rateLimit } from "@/lib/rate-limit"
import {
  createMoodEntrySchema,
  moodEntryWriteData,
  serializeMoodEntry,
} from "@/lib/mood-validation"

const createLimiter = rateLimit({ interval: 60000, max: 60 })

type SerializableEntry = Parameters<typeof serializeMoodEntry>[0]

/** Keep the idempotency key out of the public MoodEntry shape. */
function serializePublicEntry(entry: SerializableEntry): Record<string, unknown> {
  const serialized: Record<string, unknown> = { ...serializeMoodEntry(entry) }
  delete serialized.clientMutationId
  return serialized
}

function replayResponse(entry: SerializableEntry) {
  return NextResponse.json(
    { ...serializePublicEntry(entry), newlyUnlocked: [], replayed: true },
    { status: 200 }
  )
}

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

  const mutationId = parsed.data.clientMutationId ?? null

  if (mutationId) {
    const existing = await prisma.moodEntry.findFirst({
      where: { userId, clientMutationId: mutationId },
    })
    if (existing) {
      return replayResponse(existing)
    }
  }

  let entry
  try {
    entry = await prisma.moodEntry.create({
      data: {
        ...moodEntryWriteData(parsed.data),
        userId,
        clientMutationId: mutationId,
      },
    })
  } catch (error) {
    // A concurrent retry can win the insert after our pre-check; re-read its row
    // instead of failing the replay.
    if (mutationId && isUniqueViolation(error)) {
      const existing = await prisma.moodEntry.findFirst({
        where: { userId, clientMutationId: mutationId },
      })
      if (existing) {
        return replayResponse(existing)
      }
    }
    throw error
  }

  const newlyUnlocked = await checkAndUnlockAchievementsSafely(userId)

  return NextResponse.json(
    {
      ...serializePublicEntry(entry),
      newlyUnlocked,
    },
    { status: 201 }
  )
}
