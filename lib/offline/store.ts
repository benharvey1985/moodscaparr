import * as React from "react"
import { listOutbox } from "./db"
import type { OutboxItem } from "./types"

export interface OutboxState {
  pendingCount: number
  conflicts: OutboxItem[]
  authRequired: boolean
  syncing: boolean
}

const EMPTY_STATE: OutboxState = {
  pendingCount: 0,
  conflicts: [],
  authRequired: false,
  syncing: false,
}

let currentUserId: string | null = null
let snapshot: OutboxState = EMPTY_STATE
const listeners = new Set<() => void>()

function publish(next: OutboxState) {
  snapshot = next
  for (const listener of listeners) listener()
}

export async function refreshOutbox(): Promise<void> {
  if (!currentUserId) {
    publish(EMPTY_STATE)
    return
  }
  const items = await listOutbox(currentUserId)
  publish({
    pendingCount: items.filter((item) => item.status === "pending" || item.status === "syncing").length,
    conflicts: items.filter((item) => item.status === "conflict"),
    authRequired: items.some((item) => item.status === "auth"),
    syncing: items.some((item) => item.status === "syncing"),
  })
}

// Call after outbox mutations so subscribers re-read.
export function emit(): Promise<void> {
  return refreshOutbox()
}

export function setOutboxUser(userId: string | null): void {
  currentUserId = userId
  void refreshOutbox()
}

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange)
  return () => {
    listeners.delete(onStoreChange)
  }
}

function getSnapshot() {
  return snapshot
}

function getServerSnapshot() {
  return EMPTY_STATE
}

export function useOutboxState() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
