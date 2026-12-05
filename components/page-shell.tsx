import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

const widths = {
  "3xl": "max-w-3xl",
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
} as const

interface PageShellProps {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  maxWidth?: keyof typeof widths
  children: ReactNode
}

export function PageShell({
  title,
  description,
  action,
  maxWidth = "5xl",
  children,
}: PageShellProps) {
  return (
    <div className={cn("mx-auto w-full space-y-6 p-4 sm:p-6", widths[maxWidth])}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-heading text-display font-semibold">{title}</h1>
          {description ? (
            <p className="text-label text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}
