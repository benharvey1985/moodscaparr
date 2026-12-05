"use client"

import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const variants = {
  default: "bg-background border",
  success: "bg-success/10 border-success/30 text-success",
  error: "bg-destructive/10 border-destructive/30 text-destructive",
} as const

interface ToastProps {
  id: string
  message: string
  variant?: keyof typeof variants
  onDismiss: (id: string) => void
  onPause?: () => void
  onResume?: () => void
}

function Toast({ id, message, variant = "default", onDismiss, onPause, onResume }: ToastProps) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-atomic="true"
      onMouseEnter={onPause}
      onMouseLeave={onResume}
      onFocus={onPause}
      onBlur={onResume}
      className={cn(
        "pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-lg border px-4 py-3 text-sm shadow-lg animate-in slide-in-from-top-2 motion-reduce:animate-none",
        variants[variant]
      )}
    >
      <span className="flex-1">{message}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Dismiss notification: ${message}`}
        onClick={() => onDismiss(id)}
        className="-mr-2 shrink-0 opacity-70 hover:opacity-100 max-lg:size-11"
      >
        <X className="size-3.5" aria-hidden="true" />
      </Button>
    </div>
  )
}

export { Toast, type ToastProps }
