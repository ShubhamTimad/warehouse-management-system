import * as React from "react";
import { orderListToolbar } from "@/components/layout/list-toolbar-order";
import { Search, Inbox, Eye, ListFilter, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fuzzyMatch } from "@/lib/fuzzy-search";
import { ColumnMultiSelect } from "@/components/layout/column-multi-select";
import { AdminTablePagination } from "@/components/layout/list-page-ui";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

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
    blue: "text-foreground hover:bg-muted hover:text-primary",
    rose: "text-destructive hover:bg-destructive/10 hover:text-destructive",
    emerald: "text-status-success hover:bg-status-success/10",
    slate: "text-foreground hover:bg-muted",
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      className={cn(
        "h-8 gap-1.5 px-2.5 text-xs font-medium",
        size !== "sm" && "h-9 px-3 text-sm",
        variantClasses[variant] || variantClasses.blue,
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  );
}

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
      className={cn("app-panel flex flex-col overflow-hidden", className)}
      {...props}
    >
      {title || headerActions ? (
        <div className="app-panel-header bg-muted/20">
          <div>
            {title ? <h3 className="app-panel-title">{title}</h3> : null}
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

function isFilterableColumn(col) {
  if (col.filterable === false) return false;
  const key = String(col.key || "").toLowerCase();
  if (!key || key === "sr_no" || key === "srno" || key === "action" || key === "actions") {
    return false;
  }
  return true;
}

function rawColumnValue(row, col) {
  if (typeof col.filterValue === "function") return col.filterValue(row);
  const val = row?.[col.key];
  if (val === null || val === undefined) return "";
  return String(val);
}

/**
 * Reusable Takeda-style Filter toggle button for list toolbars.
 */
export function ListFilterToggleButton({
  open,
  activeCount = 0,
  onToggle,
  className,
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(
        "h-9 gap-1.5 px-3",
        open && "border-primary/40 bg-primary/5 text-primary",
        className,
      )}
      aria-expanded={open}
      onClick={onToggle}
    >
      <ListFilter className="size-4" aria-hidden />
      <span className="inline-flex items-center gap-0.5">
        Filter
        {activeCount > 0 ? (
          <span className="text-xs font-semibold text-primary">({activeCount})</span>
        ) : null}
      </span>
    </Button>
  );
}

export function CommonListView({
  columns = [],
  data = [],
  loading = false,
  search = "",
  onSearchChange,
  searchPlaceholder = "Search Record...",
  onRowClick,
  pagination,
  toolbarActions,
  emptyMessage = "No Record Found",
  showSrNo = true,
  enableColumnFilters = true,
  className,
  tableClassName,
  keyExtractor = (item, idx) => item?.id || item?._id || item?.document_no || idx,
}) {
  const [columnFiltersOpen, setColumnFiltersOpen] = React.useState(false);
  const [columnFilters, setColumnFilters] = React.useState({});

  const effectiveColumns = React.useMemo(() => {
    if (
      !showSrNo ||
      columns.some(
        (c) => c.key === "sr_no" || c.key === "srNo" || c.header === "Sr. No.",
      )
    ) {
      return columns;
    }
    return [
      {
        key: "sr_no",
        header: "Sr. No.",
        width: "56px",
        filterable: false,
        headerClassName: "w-14",
        cellClassName: "w-14 font-mono text-xs text-muted-foreground",
        render: (_val, _row, idx) => {
          if (Object.values(columnFilters).some((value) => String(value || "").trim()) || String(search || "").trim()) return idx + 1;
          if (pagination?.page && pagination?.pageSize) {
            return (pagination.page - 1) * pagination.pageSize + idx + 1;
          }
          return idx + 1;
        },
      },
      ...columns,
    ];
  }, [columns, showSrNo, pagination, columnFilters, search]);

  const activeColumnFilterCount = React.useMemo(() => {
    return Object.values(columnFilters).filter((val) =>
      Array.isArray(val) ? val.length > 0 : String(val || "").trim().length > 0,
    ).length;
  }, [columnFilters]);

  const filteredData = React.useMemo(() => {
    if (!Array.isArray(data) || activeColumnFilterCount === 0) return data;
    return data.filter((row) =>
      effectiveColumns.every((col) => {
        const filterVal = columnFilters[col.key];
        if (!filterVal || (Array.isArray(filterVal) && filterVal.length === 0)) {
          return true;
        }
        const cellText = rawColumnValue(row, col).trim();
        if (Array.isArray(filterVal)) {
          const lower = cellText.toLowerCase();
          return filterVal.some((v) => lower === String(v).trim().toLowerCase());
        }
        return fuzzyMatch(cellText, filterVal);
      }),
    );
  }, [data, effectiveColumns, columnFilters, activeColumnFilterCount]);

  function clearAllFilters() {
    setColumnFilters({});
    onSearchChange?.("");
  }

  const hasToolbar = Boolean(onSearchChange || toolbarActions || enableColumnFilters);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {hasToolbar ? (
        <div className="app-list-toolbar shrink-0 justify-between" ref={(element) => orderListToolbar(element)}>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {onSearchChange ? (
              <div className="relative min-w-[14rem] max-w-md flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  type="text"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-9 w-full pr-8 pl-9 text-sm shadow-none"
                />
                {search ? (
                  <button
                    type="button"
                    aria-label="Clear Search"
                    onClick={() => onSearchChange("")}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                ) : null}
              </div>
            ) : null}

            {enableColumnFilters ? (
              <ListFilterToggleButton
                open={columnFiltersOpen}
                activeCount={activeColumnFilterCount}
                onToggle={() => setColumnFiltersOpen((open) => !open)}
              />
            ) : null}

            {activeColumnFilterCount > 0 || String(search || "").trim() ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 px-3"
                onClick={clearAllFilters}
              >
                Clear
              </Button>
            ) : null}
          </div>

          {toolbarActions ? (
            <div className="flex flex-wrap items-center gap-2">{toolbarActions}</div>
          ) : null}
        </div>
      ) : null}

      <div className="app-data-table-card flex min-h-0 flex-col overflow-hidden">
        <div className="app-data-table-wrap min-h-0 flex-1">
          <table className={cn("w-full min-w-full border-collapse text-left", tableClassName)}>
            <thead>
              <tr className="border-b border-border bg-muted/35">
                {effectiveColumns.map((col, cIdx) => (
                  <th
                    key={col.key || cIdx}
                    style={col.width ? { width: col.width } : {}}
                    className={cn(
                      "px-3 py-3 xl:px-5 text-[11px] font-semibold tracking-wide text-muted-foreground/85 select-none whitespace-nowrap",
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                          ? "text-center"
                          : "text-left",
                      col.headerClassName,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>

              {enableColumnFilters && columnFiltersOpen ? (
                <tr className="border-b border-border/60 bg-muted/20">
                  {effectiveColumns.map((col, cIdx) => {
                    if (!isFilterableColumn(col)) {
                      return <th key={col.key || cIdx} className="px-3 py-2 xl:px-5" />;
                    }
                    const label = typeof col.header === "string" ? col.header : col.key;
                    const options = Array.isArray(col.filterOptions) ? col.filterOptions
                      : /^status$/i.test(String(label).trim())
                        ? [...new Set(data.map((row) => String(rawColumnValue(row, col) || "").trim()).filter(Boolean))].sort().map((value) => ({ value, label: value }))
                        : null;
                    return (
                      <th key={col.key || cIdx} className="px-3 py-2 font-normal normal-case tracking-normal xl:px-5">
                        {options ? (
                          <ColumnMultiSelect
                            values={Array.isArray(columnFilters[col.key]) ? columnFilters[col.key] : []}
                            options={options}
                            placeholder={`All ${label}`}
                            ariaLabel={`Filter ${label}`}
                            onChange={(next) =>
                              setColumnFilters((prev) => ({ ...prev, [col.key]: next }))
                            }
                          />
                        ) : (
                          <Input
                            type="text"
                            value={typeof columnFilters[col.key] === "string" ? columnFilters[col.key] : ""}
                            onChange={(e) =>
                              setColumnFilters((prev) => ({ ...prev, [col.key]: e.target.value }))
                            }
                            placeholder={`Filter ${label}`}
                            aria-label={`Filter ${label}`}
                            className="h-8 min-w-[7rem] text-xs font-normal shadow-none"
                          />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ) : null}
            </thead>

            <tbody className="divide-y divide-border/60">
              {loading ? (
                Array.from({ length: 5 }).map((_, rowIdx) => (
                  <tr key={`skel-${rowIdx}`} className="animate-pulse">
                    {effectiveColumns.map((col, cIdx) => (
                      <td key={cIdx} className="px-3 py-3.5 xl:px-5">
                        <div className="h-4 w-3/4 rounded bg-muted" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredData && filteredData.length > 0 ? (
                filteredData.map((row, rIdx) => (
                  <tr
                    key={keyExtractor(row, rIdx)}
                    onClick={() => onRowClick?.(row)}
                    className={cn(
                      "app-table-row-interactive",
                      onRowClick && "cursor-pointer",
                    )}
                  >
                    {effectiveColumns.map((col, cIdx) => (
                      <td
                        key={col.key || cIdx}
                        className={cn(
                          "min-h-[var(--app-table-row-height)] px-3 py-3.5 xl:px-5 text-sm font-normal text-foreground align-middle whitespace-nowrap",
                          col.align === "right"
                            ? "text-right"
                            : col.align === "center"
                              ? "text-center"
                              : "text-left",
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
                  <td colSpan={effectiveColumns.length} className="app-empty-state">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Inbox className="size-8 text-muted-foreground/40" />
                      <span>{emptyMessage}</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pagination ? (
          <AdminTablePagination
            page={activeColumnFilterCount > 0 ? 1 : pagination.page}
            totalPages={activeColumnFilterCount > 0 ? 1 : pagination.totalPages}
            total={
              activeColumnFilterCount > 0
                ? filteredData.length
                : (pagination.total ?? filteredData.length)
            }
            pageSize={pagination.pageSize || 20}
            onPageChange={pagination.onPageChange}
            onPageSizeChange={pagination.onPageSizeChange}
          />
        ) : null}
      </div>
    </div>
  );
}
