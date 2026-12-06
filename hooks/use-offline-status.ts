"use client"

import { useSyncExternalStore } from "react"
import { useOutboxState } from "@/lib/offline/store"

function subscribe(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange)
  window.addEventListener("offline", onStoreChange)
  return () => {
    window.removeEventListener("online", onStoreChange)
    window.removeEventListener("offline", onStoreChange)
  }
}

function getSnapshot() {
  return !navigator.onLine
}

function getServerSnapshot() {
  return false
}

/**
 * Edit/delete affordances are enabled only with a connection and a live session.
 * Offline changes are not queued, so the UI must not offer them.
 */
export function useOfflineStatus() {
  const isOffline = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const { authRequired } = useOutboxState()
  const canEdit = !isOffline && !authRequired
  return {
    isOffline,
    canEdit,
    disabledReason: canEdit
      ? null
      : authRequired
        ? "Sign in to edit or delete"
        : "Editing and deleting need a connection",
  }
}
