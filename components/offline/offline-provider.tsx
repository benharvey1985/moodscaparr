"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react"
import { authClient } from "@/lib/auth-client"
import { deleteOutboxExceptUser } from "@/lib/offline/db"
import { replayOutbox } from "@/lib/offline/replay"
import { refreshOutbox, setOutboxUser, useOutboxState } from "@/lib/offline/store"
import type { OutboxItem } from "@/lib/offline/types"
import { ConflictDialog } from "./conflict-dialog"

interface OfflineContextValue {
  pendingCount: number
  authRequired: boolean
  conflicts: OutboxItem[]
  retry: () => void
}

const OfflineContext = createContext<OfflineContextValue | null>(null)

export function useOffline(): OfflineContextValue {
  const context = useContext(OfflineContext)
  if (!context) throw new Error("useOffline must be inside OfflineProvider")
  return context
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = authClient.useSession()
  const userId = session?.user?.id
  const { pendingCount, authRequired, conflicts } = useOutboxState()

  const replay = useCallback(async () => {
    if (!userId) return
    await replayOutbox(userId)
    await refreshOutbox()
  }, [userId])

  // Purge other users once this session is known. The guard is load-bearing:
  // an early call with an undefined id would delete every retained queue.
  useEffect(() => {
    if (!userId) {
      // Keep the expired-session banner visible when a session disappears.
      // This provider only mounts inside the authenticated app layout, and
      // sign-out clears the queue before navigating away.
      return
    }
    let active = true
    const sync = async () => {
      try {
        await deleteOutboxExceptUser(userId)
      } catch {
        // Private mode: replay still runs; the purge is retried on the next mount.
      }
      if (!active) return
      setOutboxUser(userId)
      await replay()
    }
    void sync()
    return () => {
      active = false
    }
  }, [userId, replay])

  useEffect(() => {
    if (!userId) return
    const trigger = () => {
      void replay()
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") trigger()
    }
    window.addEventListener("online", trigger)
    window.addEventListener("focus", trigger)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      window.removeEventListener("online", trigger)
      window.removeEventListener("focus", trigger)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [userId, replay])

  const retry = useCallback(() => {
    void replay()
  }, [replay])

  const conflictsByAge = useMemo(
    () => [...conflicts].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [conflicts]
  )

  const value = useMemo(
    () => ({ pendingCount, authRequired, conflicts: conflictsByAge, retry }),
    [pendingCount, authRequired, conflictsByAge, retry]
  )

  return (
    <OfflineContext.Provider value={value}>
      {children}
      <ConflictDialog conflicts={conflictsByAge} />
    </OfflineContext.Provider>
  )
}
