import { Card, CardContent, CardHeader } from "@/components/ui/card"

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-dvh items-center justify-center pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
    >
      <Card className="w-full max-w-sm rounded-(--radius-moderate)">
        <CardHeader>
          <p className="text-center font-heading text-heading font-semibold tracking-tight">
            Moodscaparr
          </p>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  )
}
