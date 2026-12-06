"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { authClient } from "@/lib/auth-client"
import { createMoodEntry, updateMoodEntry } from "@/lib/api/mood-entries"
import { planConflictResolution, type ConflictAction } from "@/lib/offline/conflict"
import { deleteOutboxItem } from "@/lib/offline/db"
import { refreshOutbox } from "@/lib/offline/store"
import type { OutboxItem } from "@/lib/offline/types"
import { getQueryClient } from "@/lib/query-client"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const REPLAYED_KEYS = [
  ["mood-entries"],
  ["history"],
  ["stats"],
  ["streak"],
  ["analytics"],
  ["calendar"],
  ["achievements"],
] as const

async function refreshAfterResolution() {
  const queryClient = getQueryClient()
  await Promise.all(
    REPLAYED_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey }))
  )
  await refreshOutbox()
}

export function ConflictDialog({ conflicts }: { conflicts: OutboxItem[] }) {
  const router = useRouter()
  const { data: session } = authClient.useSession()
  const userId = session?.user?.id
  const [busy, setBusy] = useState<ConflictAction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const item = conflicts[0]

  if (!userId || !item) return null

  async function resolve(action: ConflictAction) {
    if (!userId || busy) return
    const current = conflicts[0]
    if (!current) return

    setBusy(action)
    setError(null)
    try {
      const plan = planConflictResolution(action, current)
      if (plan.op === "update") {
        const { clientMutationId, ...payload } = current.payload
        void clientMutationId
        await updateMoodEntry(plan.existingId, payload)
        await deleteOutboxItem(current.id)
      } else if (plan.op === "create") {
        // A new mutation id is required; reusing the old one would replay, not create.
        await createMoodEntry({ ...current.payload, clientMutationId: crypto.randomUUID() })
        await deleteOutboxItem(current.id)
      } else if (plan.op === "delete") {
        await deleteOutboxItem(current.id)
      } else {
        // No server id to replace: hand the payload to the wizard instead of a PUT.
        try {
          sessionStorage.setItem(
            `offline-conflict-draft:${userId}`,
            JSON.stringify({ id: current.id, payload: current.payload })
          )
        } catch {
          // Storage can be unavailable in private/restricted browser contexts.
        }
        router.push("/wizard")
        return
      }
      await refreshAfterResolution()
    } catch (cause) {
      console.error("Conflict resolution failed", cause)
      setError("Could not resolve the queued log. Try again.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Resolve queued log</DialogTitle>
          <DialogDescription>
            A log saved offline matches one already on the server. Keep one of them or
            discard the queued copy.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void resolve("discard")}
          >
            {busy === "discard" ? "Discarding..." : "Discard queued"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void resolve("keep")}
          >
            {busy === "keep" ? "Saving..." : "Keep both"}
          </Button>
          <Button type="button" disabled={busy !== null} onClick={() => void resolve("replace")}>
            {busy === "replace" ? "Replacing..." : "Replace existing"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
