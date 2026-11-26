import { Download, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function InboundListToolbar({
  search,
  onSearchChange,
  filteredCount,
  totalCount,
  placeholder,
  onExport,
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  onClearDateFilter,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
      <div className="relative min-w-[14rem] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
          aria-hidden
        />

        <Input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={placeholder || "Search by available headers..."}
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>

      {(onFromDateChange || onToDateChange) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <label className="flex items-center gap-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">From</span>
            <input
              type="date"
              value={fromDate || ""}
              max={toDate || undefined}
              onChange={(e) => onFromDateChange?.(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <label className="flex items-center gap-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">To</span>
            <input
              type="date"
              value={toDate || ""}
              min={fromDate || undefined}
              onChange={(e) => onToDateChange?.(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          {(fromDate || toDate) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={onClearDateFilter}
              title="Clear date filter"
            >
              <X className="mr-1 size-3.5" />
              Clear
            </Button>
          )}
        </div>
      )}

      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {filteredCount === totalCount
          ? `${totalCount} records`
          : `${filteredCount} / ${totalCount}`}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9"
        onClick={onExport}
      >
        <Download className="size-4" aria-hidden />
        Export
      </Button>
    </div>
  );
}

export const inboundCompactCellClass = "py-2.5";
