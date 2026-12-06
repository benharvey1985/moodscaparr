"use client"

import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ErrorBoundary } from "@/components/ui/error-boundary"
import { WizardSkeleton } from "@/components/ui/loading-skeleton"
import { WizardPage } from "@/components/wizard/wizard-page"
import { fullSchema, type WizardFormData } from "@/components/wizard/wizard-provider"
import { fetchMoodEntry } from "@/lib/api/mood-entries"
import { authClient } from "@/lib/auth-client"
import { isValidDateOnly } from "@/lib/dates"
import { deleteOutboxItem } from "@/lib/offline/db"
import { refreshOutbox } from "@/lib/offline/store"
import { PageShell } from "@/components/page-shell"

function WizardEditContent() {
  const searchParams = useSearchParams()
  const editId = searchParams.get("id") || undefined
  const requestedDate = searchParams.get("date")
  const initialLocalDate = !editId && isValidDateOnly(requestedDate)
    ? requestedDate
    : undefined

  return (
    <PageShell maxWidth="3xl" title={editId ? "Edit Entry" : "New Entry"}>
      <WizardEditor
        key={editId ?? initialLocalDate ?? "new"}
        editId={editId}
        initialLocalDate={initialLocalDate}
      />
    </PageShell>
  )
}

interface ConflictDraft {
  id: string | null
  data?: WizardFormData
  key: string | null
}

const NO_CONFLICT_DRAFT: ConflictDraft = { id: null, key: null }

// Reads the user-scoped conflict draft without consuming it; the mount effect below
// removes it after this render has captured it into state.
function readConflictDraft(userId: string | undefined): ConflictDraft {
  if (!userId || typeof window === "undefined") return NO_CONFLICT_DRAFT
  const key = `offline-conflict-draft:${userId}`
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return NO_CONFLICT_DRAFT
    const stored = JSON.parse(raw) as { id?: unknown; payload?: unknown }
    const parsed = fullSchema.safeParse(stored?.payload ?? stored)
    const id = typeof stored?.id === "string" ? stored.id : null
    if (!parsed.success) return { id, key }
    return {
      id,
      key,
      data: { ...parsed.data, activities: parsed.data.activities ?? [] },
    }
  } catch {
    // A corrupt draft is ignored; the user can still start a fresh entry.
    return NO_CONFLICT_DRAFT
  }
}

function WizardEditor({
  editId,
  initialLocalDate,
}: {
  editId?: string
  initialLocalDate?: string
}) {
  const { data: session, isPending } = authClient.useSession()
  const userId = session?.user?.id

  // A conflict prefill is user-scoped, so the non-edit flow waits for the session
  // before mounting the form that reads the draft. Edit mode never reads a draft.
  if (!editId && (isPending || !userId)) return <WizardSkeleton />

  return (
    <WizardEditorInner
      editId={editId}
      initialLocalDate={initialLocalDate}
      userId={userId}
    />
  )
}

function WizardEditorInner({
  editId,
  initialLocalDate,
  userId,
}: {
  editId?: string
  initialLocalDate?: string
  userId?: string
}) {
  const [draft] = useState<ConflictDraft>(() =>
    editId ? NO_CONFLICT_DRAFT : readConflictDraft(userId)
  )
  const [initialData, setInitialData] = useState<WizardFormData | undefined>(draft.data)
  const [loading, setLoading] = useState(!!editId)
  const [error, setError] = useState<string | null>(null)

  // Consume the draft once it has been read into state. The outbox item is deleted
  // only after a successful save, so abandoning the wizard keeps the queued log.
  useEffect(() => {
    if (!draft.key) return
    try {
      sessionStorage.removeItem(draft.key)
    } catch {
      // Storage can be unavailable in private/restricted browser contexts.
    }
  }, [draft.key])

  const handleSaved = useCallback(() => {
    if (!draft.id) return
    void deleteOutboxItem(draft.id)
      .then(() => refreshOutbox())
      .catch(() => {})
  }, [draft.id])

  useEffect(() => {
    if (!editId) return

    let active = true
    fetchMoodEntry(editId)
      .then((entry) => {
        if (!active) return
        setInitialData({
          category: entry.category,
          moodIndex: entry.moodIndex,
          intensity: entry.intensity,
          localDate: entry.localDate,
          activities: entry.activities,
          weather: entry.weather,
          sleepHours: entry.sleepHours,
          sleepQuality: entry.sleepQuality,
          energyLevel: entry.energyLevel,
          stressLevel: entry.stressLevel,
          reflection1: entry.reflection1,
          reflection2: entry.reflection2,
          reflection3: entry.reflection3,
          reflection4: entry.reflection4,
        })
      })
      .catch((loadError) => {
        console.error("Entry load failed", loadError)
        if (active) setError("Could not load this entry. Try again.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [editId])

  if (loading) return <WizardSkeleton />

  return (
    <>
      {error && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center">
          <p className="text-sm font-medium text-destructive">Entry not found</p>
          <p className="mt-1 text-xs text-muted-foreground">{error}</p>
          <Link
            href="/dashboard"
            className="mt-3 inline-flex h-8 items-center justify-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/80"
          >
            Back to Dashboard
          </Link>
        </div>
      )}
      {!error && (
        <WizardPage
          editId={editId}
          initialData={initialData}
          initialLocalDate={initialLocalDate}
          onSaved={handleSaved}
        />
      )}
    </>
  )
}

export function WizardEdit() {
  return (
    <ErrorBoundary>
      <WizardEditContent />
    </ErrorBoundary>
  )
}
