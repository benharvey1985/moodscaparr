import type { CreateMoodEntryInput } from "../../types/mood"

export type OutboxStatus = "pending" | "syncing" | "conflict" | "auth" | "failed"

export interface OutboxItem {
  /** Same value as `payload.clientMutationId`; the server dedupes on it. */
  id: string
  userId: string
  payload: CreateMoodEntryInput & { clientMutationId: string }
  createdAt: string
  attempts: number
  status: OutboxStatus
  lastError?: string
  conflict?: { existingId?: string }
}
