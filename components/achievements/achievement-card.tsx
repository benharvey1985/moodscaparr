"use client"

import type { UserAchievement } from "@/types/achievements"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const categoryColors: Record<string, { bg: string; text: string; bar: string; border: string }> = {
  milestone: {
    bg: "bg-success/10",
    text: "text-success",
    bar: "bg-success",
    border: "border-success/30",
  },
  streak: {
    bg: "bg-warning/10",
    text: "text-warning",
    bar: "bg-warning",
    border: "border-warning/30",
  },
  exploration: {
    bg: "bg-primary/10",
    text: "text-primary",
    bar: "bg-primary",
    border: "border-primary/30",
  },
  special: {
    bg: "bg-secondary/10",
    text: "text-secondary",
    bar: "bg-secondary",
    border: "border-secondary/30",
  },
}

interface AchievementCardProps {
  achievement: UserAchievement
}

export function AchievementCard({ achievement }: AchievementCardProps) {
  const { definition, isUnlocked, progress, maxProgress } = achievement
  const colors = categoryColors[definition.category] ?? categoryColors.milestone
  const safeMax = Math.max(1, maxProgress)
  const currentProgress = Math.min(Math.max(progress, 0), safeMax)
  const percentage = Math.round((currentProgress / safeMax) * 100)

  return (
    <Card
      className={cn(
        "flex flex-col gap-2 p-4 transition-all motion-reduce:transition-none",
        isUnlocked ? "shadow-sm" : "border-border",
        isUnlocked && colors.border,
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn("text-2xl", !isUnlocked && "grayscale")} aria-hidden="true">
          {definition.icon}
        </span>
        {isUnlocked ? (
          <Badge variant="default" className="bg-mood-positive-medium text-xs text-mood-on-dark">
            Unlocked
          </Badge>
        ) : (
          <Badge variant="secondary" className="text-xs">Locked</Badge>
        )}
      </div>
      <div>
        <h3 className={cn("text-sm font-semibold", isUnlocked ? colors.text : "text-foreground")}>
          {definition.title}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{definition.description}</p>
      </div>
      <div className="mt-auto space-y-1">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{currentProgress} / {safeMax}</span>
          <span>{percentage}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={`${definition.title} progress`}
          aria-valuemin={0}
          aria-valuemax={safeMax}
          aria-valuenow={currentProgress}
          aria-valuetext={`${currentProgress} of ${safeMax}`}
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn("h-full rounded-full transition-all duration-300 motion-reduce:transition-none", colors.bar)}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </Card>
  )
}
