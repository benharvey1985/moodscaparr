"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { X } from "lucide-react"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

const DISMISSED_KEY = "pwa-install-dismissed:"
const DISMISSED_EVENT = "pwa-install-dismissed-change"
const noopSubscribe = () => () => {}

function readDismissed(userId: string): boolean {
  try {
    return localStorage.getItem(`${DISMISSED_KEY}${userId}`) === "1"
  } catch {
    // Storage can be unavailable in private/restricted browser contexts.
    return false
  }
}

function subscribeDismissed(onChange: () => void): () => void {
  window.addEventListener("storage", onChange)
  window.addEventListener(DISMISSED_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(DISMISSED_EVENT, onChange)
  }
}

function getIsIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

function getIsStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function InstallPrompt() {
  const { data: session } = authClient.useSession()
  const userId = session?.user.id
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)

  // Browser capabilities are external state, so they are read without effect-driven setState.
  const isIOS = useSyncExternalStore(noopSubscribe, getIsIOS, () => false)
  const isStandalone = useSyncExternalStore(noopSubscribe, getIsStandalone, () => false)
  const dismissed = useSyncExternalStore(
    subscribeDismissed,
    () => (userId ? readDismissed(userId) : false),
    () => false
  )

  useEffect(() => {
    // iOS never fires this event, so installability must not depend on it.
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as BeforeInstallPromptEvent)
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt)
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt)
  }, [])

  if (!userId || dismissed || isStandalone) return null
  if (!isIOS && !promptEvent) return null

  function dismiss() {
    setPromptEvent(null)
    if (!userId) return
    try {
      localStorage.setItem(`${DISMISSED_KEY}${userId}`, "1")
    } catch {
      // Ignore storage failures; the prompt is at worst shown again next visit.
    }
    window.dispatchEvent(new Event(DISMISSED_EVENT))
  }

  async function install() {
    if (!promptEvent) return
    await promptEvent.prompt()
    const { outcome } = await promptEvent.userChoice
    setPromptEvent(null)
    if (outcome === "dismissed") dismiss()
  }

  return (
    <div className="flex items-start gap-2 border-b bg-muted/50 px-4 py-3" role="status">
      <p className="flex-1 text-sm">
        {isIOS ? (
          <>
            Install Moodscaparr: tap <strong>Share</strong>, then{" "}
            <strong>Add to Home Screen</strong>.
          </>
        ) : (
          <>Install Moodscaparr for quick access and offline logging.</>
        )}
      </p>
      {!isIOS && (
        <Button type="button" size="sm" onClick={install}>
          Install app
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
    </div>
  )
}
