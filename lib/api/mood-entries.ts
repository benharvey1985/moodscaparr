import type { MoodEntry, CreateMoodEntryInput, UpdateMoodEntryInput } from "@/types/mood"
import { enqueueOutbox } from "../offline/db"

export class MoodApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "MoodApiError"
    this.status = status
  }
}

async function responseError(response: Response, fallback: string): Promise<MoodApiError> {
  const body = await response.json().catch(() => null)
  const message = typeof body?.error === "string"
    ? body.error
    : body?.error
      ? JSON.stringify(body.error)
      : fallback
  return new MoodApiError(message, response.status)
}

export async function fetchMoodEntries(): Promise<MoodEntry[]> {
  const response = await fetch("/api/mood-entries", { credentials: "include" })
  if (!response.ok) throw await responseError(response, "Failed to fetch mood entries")
  return response.json()
}

export async function fetchMoodEntry(id: string): Promise<MoodEntry> {
  const response = await fetch(`/api/mood-entries/${encodeURIComponent(id)}`, {
    credentials: "include",
  })
  if (!response.ok) throw await responseError(response, "Failed to load entry")
  return response.json()
}

export interface CreateMoodEntryResponse extends MoodEntry {
  newlyUnlocked?: Array<{ badgeId: string; progress: number; isNewlyUnlocked?: boolean }>
  queued?: boolean
}

export async function createMoodEntry(
  data: CreateMoodEntryInput
): Promise<CreateMoodEntryResponse> {
  const response = await fetch("/api/mood-entries", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await responseError(response, "Failed to create entry")
  return response.json()
}

const RETRYABLE_STATUSES = [429, 502, 503, 504]

function isTransientFailure(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (error instanceof MoodApiError && RETRYABLE_STATUSES.includes(error.status))
  )
}

function queuedEntry(
  payload: CreateMoodEntryInput & { clientMutationId: string },
  userId: string,
  createdAt: string
): CreateMoodEntryResponse {
  return {
    id: `queued-${payload.clientMutationId}`,
    userId,
    category: payload.category,
    moodIndex: payload.moodIndex,
    intensity: payload.intensity,
    localDate: payload.localDate,
    date: new Date(`${payload.localDate}T12:00:00.000Z`).toISOString(),
    activities: payload.activities ?? [],
    weather: payload.weather ?? null,
    sleepHours: payload.sleepHours ?? null,
    sleepQuality: payload.sleepQuality ?? null,
    energyLevel: payload.energyLevel ?? null,
    stressLevel: payload.stressLevel ?? null,
    reflection1: payload.reflection1 ?? null,
    reflection2: payload.reflection2 ?? null,
    reflection3: payload.reflection3 ?? null,
    reflection4: payload.reflection4 ?? null,
    createdAt,
    updatedAt: createdAt,
    newlyUnlocked: [],
    queued: true,
  }
}

/**
 * Creates the entry, or queues it in the user's IndexedDB outbox when the failure is
 * transient (offline, timeout, 5xx, rate limit). Non-transient failures always throw.
 */
export async function createMoodEntryOrQueue(
  data: CreateMoodEntryInput,
  userId?: string
): Promise<CreateMoodEntryResponse> {
  const clientMutationId = data.clientMutationId ?? crypto.randomUUID()
  const payload = { ...data, clientMutationId }

  try {
    return await createMoodEntry(payload)
  } catch (error) {
    if (!userId || !isTransientFailure(error)) throw error
    const createdAt = new Date().toISOString()
    await enqueueOutbox({
      id: clientMutationId,
      userId,
      payload,
      createdAt,
      attempts: 0,
      status: "pending",
    })
    return queuedEntry(payload, userId, createdAt)
  }
}

export async function updateMoodEntry(
  id: string,
  data: UpdateMoodEntryInput
): Promise<MoodEntry> {
  const response = await fetch(`/api/mood-entries/${encodeURIComponent(id)}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await responseError(response, "Failed to update entry")
  return response.json()
}

export async function deleteMoodEntry(id: string): Promise<{ success: boolean }> {
  const response = await fetch(`/api/mood-entries/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "include",
  })
  if (!response.ok) throw await responseError(response, "Failed to delete entry")
  return response.json()
}
