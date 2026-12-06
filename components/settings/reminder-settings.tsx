"use client"

import { useState } from "react"
import { useProfile, useUpdateProfile } from "@/hooks/use-profile"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toaster"

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)

function formatHour(hour: number): string {
  if (hour === 0) return "12:00 AM"
  if (hour < 12) return `${hour}:00 AM`
  if (hour === 12) return "12:00 PM"
  return `${hour - 12}:00 PM`
}

export function ReminderSettings() {
  const { data, isLoading, isError, refetch, isFetching } = useProfile()
  const updateProfile = useUpdateProfile()
  const { addToast } = useToast()
  const [enabledDraft, setEnabledDraft] = useState<boolean | null>(null)
  const [hourDraft, setHourDraft] = useState<number | null>(null)

  if (isError) {
    return (
      <Card>
        <CardHeader><CardTitle>Reminders</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p role="alert" className="text-sm text-destructive">Could not load reminder settings.</p>
          <Button type="button" variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>
            {isFetching ? "Retrying..." : "Retry"}
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader><CardTitle>Reminders</CardTitle></CardHeader>
        <CardContent>
          <p role="status" className="text-sm text-muted-foreground">Loading reminder settings...</p>
        </CardContent>
      </Card>
    )
  }

  const savedEnabled = data.profile?.remindersEnabled ?? false
  const savedHour = data.profile?.reminderHour ?? 19
  const enabled = enabledDraft ?? savedEnabled
  const hour = hourDraft ?? savedHour
  const isDirty =
    (enabledDraft !== null && enabledDraft !== savedEnabled) ||
    (hourDraft !== null && hourDraft !== savedHour)

  async function handleSave() {
    try {
      await updateProfile.mutateAsync({ remindersEnabled: enabled, reminderHour: hour })
      setEnabledDraft(null)
      setHourDraft(null)
      addToast({ message: "Reminder settings saved", variant: "success" })
    } catch (saveError) {
      console.error("Reminder settings update failed", saveError)
      addToast({ message: "Could not save reminder settings. Try again.", variant: "error" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reminders</CardTitle>
        <CardDescription>
          Opt in to a daily email reminder to log your mood. Reminder times use your profile timezone.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Daily reminder</p>
            <p className="text-xs text-muted-foreground">{enabled ? "On" : "Off (default)"}</p>
          </div>
          <Button
            type="button"
            variant={enabled ? "default" : "outline"}
            aria-pressed={enabled}
            onClick={() => setEnabledDraft(!enabled)}
          >
            {enabled ? "Reminder emails on" : "Reminder emails off"}
          </Button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reminder-hour" className="text-sm font-medium">Reminder time</label>
          <Select
            id="reminder-hour"
            value={String(hour)}
            disabled={!enabled}
            onChange={(event) => setHourDraft(Number(event.target.value))}
          >
            {HOURS.map((option) => (
              <option key={option} value={option}>{formatHour(option)}</option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">
            Sent after this hour if you have not already logged that day.
          </p>
        </div>

        <Button type="button" onClick={handleSave} disabled={!isDirty || updateProfile.isPending}>
          {updateProfile.isPending ? "Saving..." : "Save Reminders"}
        </Button>
      </CardContent>
    </Card>
  )
}
