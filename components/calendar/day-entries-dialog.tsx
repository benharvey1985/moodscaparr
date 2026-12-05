"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { formatLocalDate } from "@/lib/dates"
import { MOODS, type MoodCategory, type MoodEntry } from "@/types/mood"

const CATEGORY_LABELS: Record<MoodCategory, string> = {
  POSITIVE: "Positive",
  NEUTRAL: "Neutral",
  NEGATIVE: "Negative",
}

interface DayEntriesDialogProps {
  date: string | null
  entries: MoodEntry[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenEntry: (entry: MoodEntry) => void
}

function formatTime(value: string): string {
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) return "Time unavailable"
  return new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
}

export function DayEntriesDialog({
  date,
  entries,
  open,
  onOpenChange,
  onOpenEntry,
}: DayEntriesDialogProps) {
  if (!date) return null

  const sorted = [...entries].sort((a, b) => {
    const bMs = Date.parse(b.createdAt)
    const aMs = Date.parse(a.createdAt)
    return (Number.isFinite(bMs) ? bMs : 0) - (Number.isFinite(aMs) ? aMs : 0)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle>
            {formatLocalDate(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
          </DialogTitle>
          <DialogDescription>
            {entries.length} {entries.length === 1 ? "entry" : "entries"}
          </DialogDescription>
        </DialogHeader>

        <div>
          {sorted.map((entry, index) => {
            const mood = MOODS[entry.category]?.[entry.moodIndex]
            return (
              <div key={entry.id}>
                {index > 0 && <Separator className="my-3" />}
                <div className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">{mood?.emoji ?? "?"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{mood?.label ?? "Unknown mood"}</p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {formatTime(entry.createdAt)} · {entry.intensity}/10 · {CATEGORY_LABELS[entry.category]}
                    </p>
                  </div>
                  <Button variant="outline" className="min-h-11" onClick={() => onOpenEntry(entry)}>
                    Open
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
