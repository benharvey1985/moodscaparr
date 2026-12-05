"use client"

import * as React from "react"
import { Toast } from "./toast"

interface ToastItem {
  id: string
  message: string
  variant?: "default" | "success" | "error"
}

interface ToastContextType {
  toasts: ToastItem[]
  addToast: (toast: Omit<ToastItem, "id">) => void
  removeToast: (id: string) => void
}

const ToastContext = React.createContext<ToastContextType | null>(null)

const AUTO_DISMISS_MS = 4000

function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used within a Toaster")
  return ctx
}

function Toaster({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])
  const timers = React.useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  )

  const clearTimer = React.useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (timer !== undefined) {
      clearTimeout(timer)
      timers.current.delete(id)
    }
  }, [])

  const scheduleDismiss = React.useCallback(
    (id: string, variant?: ToastItem["variant"]) => {
      clearTimer(id)
      // Errors persist until dismissed so they cannot scroll past unnoticed.
      if (variant === "error") return
      const timer = setTimeout(() => {
        timers.current.delete(id)
        setToasts((prev) => prev.filter((toast) => toast.id !== id))
      }, AUTO_DISMISS_MS)
      timers.current.set(id, timer)
    },
    [clearTimer]
  )

  const addToast = React.useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = Math.random().toString(36).slice(2)
      setToasts((prev) => [...prev, { ...toast, id }])
      scheduleDismiss(id, toast.variant)
    },
    [scheduleDismiss]
  )

  const removeToast = React.useCallback(
    (id: string) => {
      clearTimer(id)
      setToasts((prev) => prev.filter((t) => t.id !== id))
    },
    [clearTimer]
  )

  const pauseToast = React.useCallback(
    (id: string) => clearTimer(id),
    [clearTimer]
  )

  const resumeToast = React.useCallback(
    (id: string, variant?: ToastItem["variant"]) => scheduleDismiss(id, variant),
    [scheduleDismiss]
  )

  React.useEffect(() => {
    const registry = timers.current
    return () => {
      registry.forEach((timer) => clearTimeout(timer))
      registry.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed bottom-[calc(8.5rem+env(safe-area-inset-bottom))] left-4 right-4 z-[100] mx-auto flex max-w-sm flex-col gap-2 sm:bottom-auto sm:top-4 sm:left-auto sm:right-4 sm:mx-0"
      >
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            id={toast.id}
            message={toast.message}
            variant={toast.variant}
            onDismiss={removeToast}
            onPause={() => pauseToast(toast.id)}
            onResume={() => resumeToast(toast.id, toast.variant)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export { Toaster, useToast }
