"use client"

import { useEffect } from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html>
      <body style={{ backgroundColor: "#FFFBEB", color: "#1C1917" }}>
        <div
          style={{
            display: "flex",
            minHeight: "100vh",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <div style={{ maxWidth: "400px", width: "100%", textAlign: "center" }}>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "8px" }}>
              Something went wrong
            </h1>
            <p style={{ color: "#57534E", marginBottom: "16px", fontSize: "0.875rem" }}>
              Something went wrong. Try again.
            </p>
            <button
              onClick={() => reset()}
              style={{
                padding: "12px 20px",
                borderRadius: "8px",
                border: "none",
                background: "#92400E",
                color: "#FFFFFF",
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
