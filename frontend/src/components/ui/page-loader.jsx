import { cn } from "@/lib/utils";

export function PageLoader({ fullScreen = false, className }) {
  return (
    <div
      className={cn(
        "flex w-full items-center justify-center",
        fullScreen ? "min-h-svh bg-background" : "min-h-64",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3">
        <span
          className="size-8 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-foreground"
          aria-hidden
        />
        <p className="text-sm text-muted-foreground">Loading....</p>
      </div>
    </div>
  );
}
