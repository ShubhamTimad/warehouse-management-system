import { Skeleton } from "@/components/ui/skeleton"

function ToolbarSkeleton() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Skeleton className="h-9 w-full max-w-sm rounded-lg" />
      <Skeleton className="h-9 w-28 rounded-lg" />
      <div className="ml-auto flex gap-2">
        <Skeleton className="h-9 w-24 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
    </div>
  )
}

function TableRowSkeleton() {
  return (
    <div className="grid grid-cols-6 gap-4 border-b border-border/50 px-4 py-3.5">
      <Skeleton className="h-4 w-10" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-14" />
    </div>
  )
}

export function AdminPageLoading() {
  return (
    <div
      className="flex w-full flex-col gap-4"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-3 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>

      <div className="flex gap-1 border-b border-border/70 pb-px">
        <Skeleton className="h-9 w-24 rounded-none" />
        <Skeleton className="h-9 w-28 rounded-none" />
        <Skeleton className="h-9 w-24 rounded-none" />
        <Skeleton className="h-9 w-32 rounded-none" />
        <Skeleton className="h-9 w-20 rounded-none" />
      </div>

      <div className="overflow-hidden rounded-xl border border-border/80 bg-card shadow-[var(--app-shadow-surface)]">
        <div className="border-b border-border/60 px-4 py-4">
          <ToolbarSkeleton />
        </div>
        <div className="border-b border-border/60 bg-muted/20 px-4 py-3">
          <div className="grid grid-cols-6 gap-4">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-14" />
          </div>
        </div>
        <TableRowSkeleton />
        <TableRowSkeleton />
        <TableRowSkeleton />
        <TableRowSkeleton />
        <TableRowSkeleton />
        <TableRowSkeleton />
        <TableRowSkeleton />
        <TableRowSkeleton />
      </div>
    </div>
  )
}
