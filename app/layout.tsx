import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { ThemeProvider } from "@/components/theme-provider"
import { Providers } from "@/components/providers"
import { Toaster } from "@/components/ui/toaster"
import { FABButton } from "@/components/feedback/fab-button"
import { RegisterServiceWorker } from "@/components/pwa/register-service-worker"
import { SidebarProvider } from "@/components/ui/sidebar"
import "./globals.css"

const lora = localFont({
  src: "./fonts/lora-600.woff2",
  variable: "--font-lora",
  weight: "600",
  display: "swap",
})

const raleway = localFont({
  src: [
    { path: "./fonts/raleway-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/raleway-500.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-raleway",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Moodscaparr",
  description: "Track your daily moods and discover patterns",
  icons: {
    icon: "/favicon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Moodscaparr",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Moodscaparr",
    description: "Track your daily moods and discover patterns",
    siteName: "Moodscaparr",
    type: "website",
  },
}

export const viewport: Viewport = {
  themeColor: "#92400E",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${raleway.variable} ${lora.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <Providers>
            <SidebarProvider>
              <Toaster>
                {children}
                <FABButton />
                <RegisterServiceWorker />
              </Toaster>
            </SidebarProvider>
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  )
}
