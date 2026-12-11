import { Skeleton } from "@/components/ui/skeleton"

function StripSkeleton() {
  return (
    <div className="rounded-xl border border-border/80 bg-card px-4 py-4 shadow-[var(--app-shadow-surface)]">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-2.5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-16" />
        </div>
        <Skeleton className="size-9 rounded-lg" />
      </div>
      <Skeleton className="mt-3.5 h-3 w-28" />
      <Skeleton className="mt-2 h-1 w-full rounded-full" />
    </div>
  )
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-[var(--app-shadow-surface)]">
      <div className="flex items-center justify-between border-b border-border/60 bg-muted/15 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-4 w-14" />
      </div>
      <div className="grid grid-cols-1 items-center gap-6 px-5 py-5 sm:grid-cols-2">
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="h-28 w-52 rounded-t-full" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        </div>
        <div className="space-y-2.5">
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      </div>
    </div>
  )
}

export function DashboardLoading() {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-3 w-64" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-44 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
        </div>
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        <StripSkeleton />
        <StripSkeleton />
        <StripSkeleton />
        <StripSkeleton />
        <StripSkeleton />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <PanelSkeleton />
        <PanelSkeleton />
        <PanelSkeleton />
        <PanelSkeleton />
        <PanelSkeleton />
        <PanelSkeleton />
      </div>
    </>
  )
}
