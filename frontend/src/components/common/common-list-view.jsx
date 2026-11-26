import * as React from "react";
import { Search, ChevronLeft, ChevronRight, Inbox, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

/**
 * Common Action Button (e.g. "View" button matching user UI design)
 * Styled in a clean modern blue theme badge/button
 */
export function ListActionButton({
  children = "View",
  icon: Icon = Eye,
  onClick,
  variant = "blue", // "blue" | "rose" | "emerald" | "slate"
  size = "sm",
  className,
  ...props
}) {
  const variantClasses = {
    blue: "border-blue-200 bg-blue-50/90 text-blue-600 hover:bg-blue-100 hover:text-blue-700 hover:border-blue-300 dark:bg-blue-950/50 dark:border-blue-800 dark:text-blue-300",
    rose: "border-rose-200 bg-rose-50/90 text-rose-600 hover:bg-rose-100 hover:text-rose-700 hover:border-rose-300 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-300",
    emerald: "border-emerald-200 bg-emerald-50/90 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 hover:border-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300",
    slate: "border-slate-200 bg-slate-50/90 text-slate-700 hover:bg-slate-100 hover:text-slate-900 hover:border-slate-300 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200",
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold transition-all shadow-2xs cursor-pointer select-none",
        size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
        variantClasses[variant] || variantClasses.blue,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Common List Card Container
 */
export function ListContainer({
  title,
  subtitle,
  headerActions,
  children,
  className,
  ...props
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden dark:bg-slate-900 dark:border-slate-800",
        className,
      )}
      {...props}
    >
      {title || headerActions ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/50 dark:bg-slate-900/50 dark:border-slate-800">
          <div>
            {title ? (
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {title}
              </h3>
            ) : null}
            {subtitle ? (
              <p className="text-xs text-slate-500 font-medium dark:text-slate-400">
                {subtitle}
              </p>
            ) : null}
          </div>
          {headerActions ? (
            <div className="flex items-center gap-2">{headerActions}</div>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

/**
 * Full-featured Generic Common List View Component
 *
 * @param {Array} columns - Array of column configs: { key, header, render, className, align }
 * @param {Array} data - Array of row objects
 * @param {Boolean} loading - Loading state indicator
 * @param {String} search - Search query
 * @param {Function} onSearchChange - Search change callback
 * @param {String} searchPlaceholder - Placeholder for search bar
 * @param {Function} onRowClick - Row click handler
 * @param {Object} pagination - { page, totalPages, total, pageSize, onPageChange }
 * @param {String} emptyMessage - Message when no records found
 * @param {ReactNode} toolbarActions - Additional toolbar action elements
 */
export function CommonListView({
  columns = [],
  data = [],
  loading = false,
  search = "",
  onSearchChange,
  searchPlaceholder = "Search records...",
  onRowClick,
  pagination,
  toolbarActions,
  emptyMessage = "No records found",
  showSrNo = true,
  className,
  tableClassName,
  keyExtractor = (item, idx) => item?.id || item?._id || item?.document_no || idx,
}) {
  const effectiveColumns = React.useMemo(() => {
    if (!showSrNo || columns.some((c) => c.key === "sr_no" || c.key === "srNo" || c.header === "Sr. No.")) {
      return columns;
    }
    return [
      {
        key: "sr_no",
        header: "Sr. No.",
        width: "56px",
        headerClassName: "w-14",
        cellClassName: "w-14 font-mono text-xs text-muted-foreground",
        render: (_val, _row, idx) => {
          if (pagination?.page && pagination?.pageSize) {
            return (pagination.page - 1) * pagination.pageSize + idx + 1;
          }
          return idx + 1;
        },
      },
      ...columns,
    ];
  }, [columns, showSrNo, pagination]);
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Search & Actions Toolbar */}
      {(onSearchChange || toolbarActions) ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs dark:bg-slate-900 dark:border-slate-800">
          {onSearchChange ? (
            <div className="relative min-w-[14rem] flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <Input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 border-slate-200 bg-slate-50/50 pl-9 text-xs font-medium text-slate-800 shadow-none focus-visible:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          ) : <div />}

          {toolbarActions ? (
            <div className="flex flex-wrap items-center gap-2">{toolbarActions}</div>
          ) : null}
        </div>
      ) : null}

      {/* Table Card Wrapper */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs dark:bg-slate-900 dark:border-slate-800">
        <div className="overflow-x-auto">
          <table className={cn("w-full min-w-full border-collapse text-left", tableClassName)}>
            {/* Table Header */}
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/90 dark:bg-slate-800/80 dark:border-slate-700">
                {effectiveColumns.map((col, cIdx) => (
                  <th
                    key={col.key || cIdx}
                    style={col.width ? { width: col.width } : {}}
                    className={cn(
                      "px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 select-none whitespace-nowrap",
                      col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                      col.headerClassName,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                Array.from({ length: 5 }).map((_, rowIdx) => (
                  <tr key={`skel-${rowIdx}`} className="animate-pulse">
                    {effectiveColumns.map((col, cIdx) => (
                      <td key={cIdx} className="px-5 py-3.5">
                        <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : data && data.length > 0 ? (
                data.map((row, rIdx) => (
                  <tr
                    key={keyExtractor(row, rIdx)}
                    onClick={() => onRowClick?.(row)}
                    className={cn(
                      "transition-colors hover:bg-blue-50/50 dark:hover:bg-blue-950/30",
                      onRowClick && "cursor-pointer",
                    )}
                  >
                    {effectiveColumns.map((col, cIdx) => (
                      <td
                        key={col.key || cIdx}
                        className={cn(
                          "px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100 align-middle whitespace-nowrap",
                          col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                          col.cellClassName,
                        )}
                      >
                        {col.render
                          ? col.render(row[col.key], row, rIdx)
                          : row[col.key] !== null && row[col.key] !== undefined
                            ? String(row[col.key])
                            : "—"}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={effectiveColumns.length}
                    className="px-5 py-12 text-center text-sm font-medium text-slate-500 dark:text-slate-400"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Inbox className="size-8 text-slate-300 dark:text-slate-600" />
                      <span>{emptyMessage}</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination && pagination.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 bg-slate-50/40 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
            <span>
              Showing {((pagination.page - 1) * (pagination.pageSize || 10)) + 1}–
              {Math.min(pagination.page * (pagination.pageSize || 10), pagination.total || data.length)} of{" "}
              {pagination.total || data.length} records
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 w-7 p-0 rounded-lg border-slate-200"
                disabled={pagination.page <= 1}
                onClick={() => pagination.onPageChange?.(pagination.page - 1)}
              >
                <ChevronLeft className="size-3.5" />
              </Button>
              <span className="px-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                {pagination.page} / {pagination.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 w-7 p-0 rounded-lg border-slate-200"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => pagination.onPageChange?.(pagination.page + 1)}
              >
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
