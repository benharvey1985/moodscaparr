"use client"

import { AchievementList } from "@/components/achievements/achievement-list"
import { ErrorBoundary } from "@/components/ui/error-boundary"
import { PageShell } from "@/components/page-shell"

function AchievementsContent() {
  return (
    <PageShell maxWidth="6xl" title="Achievements">
      <AchievementList />
    </PageShell>
  )
}

export default function AchievementsPage() {
  return (
    <ErrorBoundary>
      <AchievementsContent />
    </ErrorBoundary>
  )
}
