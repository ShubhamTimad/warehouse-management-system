import * as React from"react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

import { AdminPanel, AdminTableEmptyRow } from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { TableRow } from"@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from"@/components/ui/tabs";
import { cn } from"@/lib/utils";

export { AdminTableEmptyRow };
export { CommonListView, ListActionButton, ListContainer } from"@/components/common/common-list-view";

/** Page title block for list screens (layout header shows nav title). */
export function ListPageHeader({ title, description, actions, className }) {
  return (
    <div
      className={cn("app-list-page-header flex flex-wrap items-start justify-between gap-4",
        className,
      )}
    >
      <div className="min-w-0 space-y-1.5">
        <h1 className="app-page-heading">{title}</h1>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export function WorkspaceTabs({ className, ...props }) {
  return <Tabs className={cn("app-tabs-shell", className)} {...props} />;
}

export function WorkspaceTabsList({ className, children }) {
  return (
    <div className="app-tabs-bar">
      <TabsList
        variant="line"
        className={cn("h-auto w-full max-w-none gap-0 bg-transparent p-0",
          className,
        )}
      >
        {children}
      </TabsList>
    </div>
  );
}

export function WorkspaceTabsTrigger({ className, children, ...props }) {
  return (
    <TabsTrigger
      className={cn("h-10 rounded-none px-4 text-sm font-semibold text-black dark:text-white","data-active:text-black dark:data-active:text-white",
        className,
      )}
      {...props}
    >
      {children}
    </TabsTrigger>
  );
}

export function WorkspaceTabsContent({ className, ...props }) {
  return (
    <TabsContent className={cn("mt-0 outline-none", className)} {...props} />
  );
}

/** Panel + scroll wrapper for data tables. */
export function AdminDataTable({
  title,
  description,
  headerActions,
  onBack,
  footer,
  children,
  className,
  contentClassName,
}) {
  return (
    <AdminPanel
      title={title}
      description={description}
      headerActions={headerActions}
      onBack={onBack}
      className={cn("app-data-table-card flex min-h-0 flex-col overflow-hidden",
        className,
      )}
      contentClassName={cn("flex min-h-0 flex-1 flex-col overflow-hidden p-0",
        contentClassName,
      )}
    >
      <div className="app-data-table-wrap min-h-0 flex-1">{children}</div>
      {footer}
    </AdminPanel>
  );
}

export function AdminTableBodyRow({
  className,
  interactive = true,
  onClick,
  children,
  ...props
}) {
  return (
    <TableRow
      className={cn(
        interactive &&"app-table-row-interactive",
        onClick &&"cursor-pointer",
        className,
      )}
      onClick={onClick}
      {...props}
    >
      {children}
    </TableRow>
  );
}

export function AdminTablePagination({
  page = 1,
  totalPages,
  total = 0,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  itemLabel = "records",
  loading = false,
  className,
}) {
  const calculatedTotalPages =
    totalPages ?? Math.max(1, Math.ceil(total / pageSize));
  if (!loading && total === 0) return null;

  const safePage = Math.min(Math.max(1, page), Math.max(1, calculatedTotalPages));
  const from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, total);
  const sizeOptions = Array.from(new Set([...pageSizeOptions, pageSize])).sort(
    (left, right) => left - right,
  );

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {onPageSizeChange ? (
          <>
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(event) => {
                onPageSizeChange(Number(event.target.value));
                onPageChange?.(1);
              }}
              aria-label="Rows per page"
              className="h-7 rounded-md border border-border/60 bg-background px-2 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
            >
              {sizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </>
        ) : null}
        <span className={cn("font-medium text-foreground", onPageSizeChange && "ml-1")}>
          {loading
            ? "Loading…"
            : total === 0
              ? `No ${itemLabel}`
              : `Showing ${from}–${to} of ${total}`}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="mr-2 tabular-nums">
          Page <strong className="text-foreground">{safePage}</strong> of{" "}
          <strong className="text-foreground">{calculatedTotalPages}</strong>
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-7 rounded-full"
          disabled={loading || safePage <= 1}
          onClick={() => onPageChange?.(1)}
          title="First page"
          aria-label="First page"
        >
          <ChevronsLeft className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-7 rounded-full"
          disabled={loading || safePage <= 1}
          onClick={() => onPageChange?.(Math.max(1, safePage - 1))}
          title="Previous page"
          aria-label="Previous page"
        >
          <ChevronLeft className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-7 rounded-full"
          disabled={loading || safePage >= calculatedTotalPages}
          onClick={() => onPageChange?.(Math.min(calculatedTotalPages, safePage + 1))}
          title="Next page"
          aria-label="Next page"
        >
          <ChevronRight className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-7 rounded-full"
          disabled={loading || safePage >= calculatedTotalPages}
          onClick={() => onPageChange?.(calculatedTotalPages)}
          title="Last page"
          aria-label="Last page"
        >
          <ChevronsRight className="size-3.5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
