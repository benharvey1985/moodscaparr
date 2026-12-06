"use client"

import { useState } from "react"
import { MessageSquare, RotateCcw } from "lucide-react"
import { ProfileForm } from "@/components/settings/profile-form"
import { AchievementSummary } from "@/components/settings/achievement-summary"
import { ReminderSettings } from "@/components/settings/reminder-settings"
import { InstallApp } from "@/components/settings/install-app"
import { DataExport } from "@/components/settings/data-export"
import { DataImport } from "@/components/settings/data-import"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ErrorBoundary } from "@/components/ui/error-boundary"
import { DeleteAccount } from "@/components/settings/delete-account"
import { FeedbackHistory } from "@/components/feedback/feedback-history"
import { OnboardingTour } from "@/components/onboarding/onboarding-tour"
import { PageShell } from "@/components/page-shell"

function SettingsContent() {
  const [historyOpen, setHistoryOpen] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)

  return (
    <PageShell
      maxWidth="5xl"
      title="Settings"
      description="Manage your profile, achievements, feedback, and data"
    >
      <ProfileForm />

      <AchievementSummary />

      <ReminderSettings />

      <InstallApp />

      <DataExport />

      <DataImport />

      <Card>
        <CardHeader>
          <CardTitle>Feedback &amp; Help</CardTitle>
          <CardDescription>
            Review GitHub feedback drafts or revisit the introductory tour.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setHistoryOpen(true)}>
            <MessageSquare className="mr-2 size-4" aria-hidden="true" />
            Feedback History
          </Button>
          <Button type="button" variant="outline" onClick={() => setTourOpen(true)}>
            <RotateCcw className="mr-2 size-4" aria-hidden="true" />
            Replay Tour
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Privacy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Your mood data is private to your account. You can export or permanently delete it.
            Account deletion cannot be undone.
          </p>
          <DeleteAccount />
        </CardContent>
      </Card>

      <FeedbackHistory open={historyOpen} onOpenChange={setHistoryOpen} />
      <OnboardingTour
        isOpen={tourOpen}
        onComplete={() => setTourOpen(false)}
        onSkip={() => setTourOpen(false)}
      />
    </PageShell>
  )
}

export default function SettingsPage() {
  return (
    <ErrorBoundary>
      <SettingsContent />
    </ErrorBoundary>
  )
}
