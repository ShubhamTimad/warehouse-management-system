import * as React from "react"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

/** Delay before showing the spinner so fast (<180ms) loads never flash. */
const LOADER_REVEAL_DELAY_MS = 180

export function PageLoader({
  className,
  compact = false,
}: {
  /** Ignored. The caption is always "Loading". */
  label?: string
  className?: string
  compact?: boolean
}) {
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), LOADER_REVEAL_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center transition-opacity duration-150",
        compact ? "py-6" : "min-h-[16rem] w-full flex-1",
        visible ? "opacity-100" : "opacity-0",
        className,
      )}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading"
    >
      <Loader2 className="size-7 animate-spin text-primary" aria-hidden />
      <p className="text-sm font-medium text-muted-foreground">Loading</p>
    </div>
  )
}

export function ScreenLoader() {
  return (
    <div className="flex h-svh w-full items-center justify-center bg-background">
      <PageLoader className="min-h-0 flex-none" />
    </div>
  )
}
