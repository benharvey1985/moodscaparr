"use client"

import { useOutboxState } from "@/lib/offline/store"
import { Button } from "@/components/ui/button"
import { useOffline } from "./offline-provider"

const BANNER = "flex items-center gap-3 border-b bg-muted/50 px-4 py-2 text-sm"

export function OutboxBanner() {
  const { pendingCount, authRequired, conflicts, syncing } = useOutboxState()
  const { retry } = useOffline()

  if (authRequired) {
    return (
      <div role="alert" className={BANNER}>
        <p className="flex-1">Session expired — sign in to sync.</p>
        <a href="/auth/login" className="underline underline-offset-3">
          Sign in
        </a>
      </div>
    )
  }

  if (conflicts.length > 0) {
    return (
      <div role="alert" className={BANNER}>
        <p className="flex-1">
          Resolve queued log{conflicts.length > 1 ? `s (${conflicts.length})` : ""}.
        </p>
      </div>
    )
  }

  if (pendingCount > 0) {
    return (
      <div role="status" className={BANNER}>
        <p className="flex-1">
          {syncing ? "Syncing…" : `Waiting to sync (${pendingCount})`}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={retry}>
          Retry
        </Button>
      </div>
    )
  }

  return null
}
