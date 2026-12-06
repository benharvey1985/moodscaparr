"use client"

import { useSyncExternalStore } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const noopSubscribe = () => () => {}

// Browser capabilities are external state, so they are read without effect-driven setState.
function getIsIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

function getIsStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function InstallApp() {
  const isIOS = useSyncExternalStore(noopSubscribe, getIsIOS, () => false)
  const isStandalone = useSyncExternalStore(noopSubscribe, getIsStandalone, () => false)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Install App</CardTitle>
        <CardDescription>
          Add Moodscaparr to your home screen for quick access and offline logging.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p role="status" className="text-sm text-muted-foreground">
          {isStandalone
            ? "Moodscaparr is installed on this device."
            : "This device is using Moodscaparr in a browser tab."}
        </p>
        {isIOS && !isStandalone && (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Open the Share menu in Safari.</li>
            <li>Choose “Add to Home Screen”.</li>
            <li>Confirm to install Moodscaparr.</li>
          </ol>
        )}
        {!isIOS && !isStandalone && (
          <p className="text-sm text-muted-foreground">
            Use your browser’s install option (in the address bar or menu) to add the app.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
