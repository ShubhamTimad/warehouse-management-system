import * as React from "react"
import { createPortal } from "react-dom"
import { ChevronLeft, ChevronRight, ListFilter } from "lucide-react"

import {
  AdminPanel,
  AdminTableEmptyRow,
  AdminTableLoadingRow,
} from "@/components/layout/admin-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppSelect } from "@/components/ui/select"
import { Table } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toTitleCase } from "@/lib/title-case"
import { cn } from "@/lib/utils"
import { orderListToolbar } from "./list-toolbar-order"

export { AdminTableEmptyRow, AdminTableLoadingRow }

/** Shared page size for administration lists (users, plants, departments, roles, permissions). */
export {
  CommonListView,
  ListActionButton,
  ListContainer,
} from "@/components/common/common-list-view"

export const LIST_PAGE_SIZE = 20

export type AdminListPage<T> = {
  items: T[]
  total: number
  page: number
  page_size: number
}

/** Page title block for list screens (layout header shows nav title). */
export function ListPageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("app-list-page-header flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0 space-y-1.5">
        <h1 className="app-page-heading">{toTitleCase(title)}</h1>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">{actions}</div> : null}
    </div>
  )
}

export function WorkspaceTabs({
  className,
  ...props
}: React.ComponentProps<typeof Tabs>) {
  return <Tabs className={cn("app-tabs-shell", className)} {...props} />
}

export function WorkspaceTabsList({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className="app-tabs-bar">
      <TabsList variant="line" className={cn("h-auto w-fit max-w-full gap-0 bg-transparent p-0", className)}>
        {children}
      </TabsList>
    </div>
  )
}

export function WorkspaceTabsTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsTrigger>) {
  // Title case comes from TabsTrigger primitive.
  return (
    <TabsTrigger
      className={cn(
        "h-10 rounded-none px-4 text-sm font-medium text-muted-foreground transition-colors",
        "data-active:text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </TabsTrigger>
  )
}

export function WorkspaceTabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsContent>) {
  return <TabsContent className={cn("mt-0 outline-none", className)} {...props} />
}

/** Takeda-style line tab bar for list status filters (with optional count badge). */
export function StatusFilterTabs({
  value,
  onValueChange,
  items,
  className,
}: {
  value: string
  onValueChange: (value: string) => void
  items: Array<{ id: string; label: string; count?: number }>
  className?: string
}) {
  const isNavigation = items.some((item) => ["operations", "reports", "inbound_logs", "outbound_logs"].includes(item.id));
  if (!isNavigation) return (
    <label className={cn("flex w-fit items-center gap-2 text-xs font-medium", className)}>
      <span>Status</span>
      <AppSelect value={value} onValueChange={onValueChange} className="h-9 min-w-44 text-sm">
        {items.map((item) => <option key={item.id} value={item.id}>{item.label}{item.count !== undefined ? ` (${item.count})` : ""}</option>)}
      </AppSelect>
    </label>
  );
  return (
    <WorkspaceTabs value={value} onValueChange={onValueChange} className={cn("w-full", className)}>
      <WorkspaceTabsList className="px-2">
        {items.map((tab) => {
          const isActive = value === tab.id
          return (
            <WorkspaceTabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
              {tab.count !== undefined ? (
                <span className="ml-1.5 inline-block min-w-[2.75rem] text-left tabular-nums text-muted-foreground">
                  ({tab.count})
                </span>
              ) : null}
            </WorkspaceTabsTrigger>
          )
        })}
      </WorkspaceTabsList>
    </WorkspaceTabs>
  )
}

const NON_FILTERABLE_HEADERS = new Set([
  "",
  "#",
  "sr. no.",
  "sr. no",
  "sr no",
  "sr no.",
  "action",
  "actions",
])

/** Panel + scroll wrapper for data tables with built-in per-column filtering. */
const ColumnFilterFooterContext = React.createContext<{
  active: boolean
  visibleCount: number
} | null>(null)

export function AdminDataTable({
  title,
  description,
  headerActions,
  onBack,
  footer,
  children,
  className,
  contentClassName,
  enableColumnFilters = true,
}: {
  title?: string
  description?: string
  onBack?: () => void
  headerActions?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
  contentClassName?: string
  enableColumnFilters?: boolean
}) {
  const wrapRef = React.useRef<HTMLDivElement | null>(null)
  const leadingRef = React.useRef<HTMLDivElement | null>(null)
  const [theadEl, setTheadEl] = React.useState<HTMLTableSectionElement | null>(null)
  const [tbodyEl, setTbodyEl] = React.useState<HTMLTableSectionElement | null>(null)
  const [searchRowEl, setSearchRowEl] = React.useState<HTMLElement | null>(null)
  const [hasExistingFilterButton, setHasExistingFilterButton] = React.useState(false)
  const [columns, setColumns] = React.useState<Array<{ label: string; filterable: boolean }>>([])
  const [filtersOpen, setFiltersOpen] = React.useState(false)
  const [columnFilters, setColumnFilters] = React.useState<Record<number, string>>({})
  const [visibleRowCount, setVisibleRowCount] = React.useState(0)

  const activeFilterEntries = React.useMemo(
    () =>
      Object.entries(columnFilters)
        .map(([idx, val]) => [Number(idx), val.trim().toLowerCase()] as const)
        .filter(([, val]) => val.length > 0),
    [columnFilters],
  )
  const activeFilterCount = activeFilterEntries.length

  // Discover table columns from the rendered <thead> so every table gets per-column filtering automatically.
  React.useEffect(() => {
    if (!enableColumnFilters) return
    const wrap = wrapRef.current
    if (!wrap) return
    const thead = wrap.querySelector("thead") as HTMLTableSectionElement | null
    const tbody = wrap.querySelector("tbody") as HTMLTableSectionElement | null
    setTheadEl(thead)
    setTbodyEl(tbody)
    if (!thead) {
      setColumns([])
      return
    }
    const headerRow = thead.querySelector("tr:not(.app-table-filter-row)")
    if (!headerRow) {
      setColumns([])
      return
    }
    const ths = Array.from(headerRow.querySelectorAll("th"))
    const nextCols = ths.map((th) => {
      const label = (th.textContent || "").replace(/\s+/g, " ").trim()
      const hasCheckbox = Boolean(th.querySelector('input[type="checkbox"], [role="checkbox"]'))
      const filterable = !hasCheckbox && !NON_FILTERABLE_HEADERS.has(label.toLowerCase())
      return { label, filterable }
    })
    setColumns((prev) =>
      prev.length === nextCols.length &&
      prev.every((c, i) => c.label === nextCols[i].label && c.filterable === nextCols[i].filterable)
        ? prev
        : nextCols,
    )
  }, [enableColumnFilters, children])

  // Apply column filters to rendered <tbody> rows and keep them applied when rows update.
  React.useEffect(() => {
    if (!enableColumnFilters) return
    const wrap = wrapRef.current
    if (!wrap) return
    const tbody = wrap.querySelector("tbody")
    if (!tbody) return

    const serialColumn = Array.from(wrap.querySelectorAll("thead tr:not(.app-table-filter-row) th")).findIndex(
      (cell) => /^sr\.?\s*no\.?$/i.test((cell.textContent || "").trim()),
    );
    const originalNumbers = new Map<HTMLElement, string>();
    const numberVisibleRow = (row: HTMLTableRowElement, number: number) => {
      if (serialColumn < 0 || activeFilterEntries.length === 0) return;
      const cell = row.children[serialColumn] as HTMLElement | undefined;
      if (!cell) return;
      if (!originalNumbers.has(cell)) originalNumbers.set(cell, cell.textContent || "");
      const next = String(number);
      if (cell.textContent !== next) cell.textContent = next;
    };
    const applyFilters = () => {
      const rows = Array.from(tbody.querySelectorAll(":scope > tr")) as HTMLTableRowElement[]
      let matchedCount = 0
      for (const row of rows) {
        if (row.classList.contains("app-table-filter-empty-row")) continue
        // Leave single-cell empty/loading rows visible.
        if (row.children.length === 1 && (row.children[0] as HTMLTableCellElement).colSpan > 1) {
          row.style.display = ""
          continue
        }
        if (activeFilterEntries.length === 0) {
          row.style.display = ""
          matchedCount += 1
          continue
        }
        const cells = Array.from(row.children)
        const matches = activeFilterEntries.every(([colIdx, needle]) => {
          const cellText = (cells[colIdx]?.textContent || "")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase()
          const tokens = needle.split(/\s+/).filter(Boolean)
          return tokens.every((token) => cellText.includes(token))
        })
        row.style.display = matches ? "" : "none"
        if (matches) {
          matchedCount += 1;
          numberVisibleRow(row, matchedCount);
        }
      }
      setVisibleRowCount((prev) => (prev === matchedCount ? prev : matchedCount))
    }

    applyFilters()
    const observer = new MutationObserver(applyFilters)
    observer.observe(tbody, { childList: true, subtree: true, characterData: true })
    return () => {
      observer.disconnect()
      for (const [cell, original] of originalNumbers) {
        if (cell.isConnected && cell.textContent !== original) cell.textContent = original;
      }
    }
  }, [enableColumnFilters, activeFilterEntries, children])

  // Click-row-to-open & hide redundant single-Detail Action column (matches Takeda-ATT list UX).
  React.useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const thead = wrap.querySelector("thead")
    const tbody = wrap.querySelector("tbody")
    if (!thead || !tbody) return

    const syncActionColumn = () => {
      const headerRow = thead.querySelector("tr:not(.app-table-filter-row)")
      if (!headerRow) return
      const ths = Array.from(headerRow.querySelectorAll("th")) as HTMLTableCellElement[]
      const actionColIdx = ths.findIndex((th) =>
        /^actions?$/i.test((th.textContent || "").trim()),
      )
      if (actionColIdx === -1) return

      const dataRows = (Array.from(tbody.querySelectorAll(":scope > tr")) as HTMLTableRowElement[]).filter(
        (row) => !(row.children.length === 1 && (row.children[0] as HTMLTableCellElement).colSpan > 1),
      )

      const hasMultiAction = dataRows.some((row) => {
        const cell = row.children[actionColIdx]
        if (!cell) return false
        return cell.querySelectorAll("button, a").length > 1
      })

      const hideActionCol = !hasMultiAction
      ths[actionColIdx].style.display = hideActionCol ? "none" : ""

      const filterRow = thead.querySelector("tr.app-table-filter-row")
      if (filterRow && filterRow.children[actionColIdx]) {
        ;(filterRow.children[actionColIdx] as HTMLElement).style.display = hideActionCol ? "none" : ""
      }

      for (const row of dataRows) {
        const cell = row.children[actionColIdx] as HTMLElement | undefined
        if (cell) {
          cell.style.display = hideActionCol ? "none" : ""
          const primaryAction = cell.querySelector("button, a")
          if (primaryAction) {
            row.style.cursor = "pointer"
          }
        }
      }
    }

    const onTbodyClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('button, a, input, select, textarea, details, summary, [role="button"], [role="checkbox"], [role="menuitem"]')) {
        return
      }
      const row = target.closest("tr") as HTMLTableRowElement | null
      if (!row || row.parentElement !== tbody || row.dataset.disableRowOpen === "true") return
      if (row.children.length === 1 && (row.children[0] as HTMLTableCellElement).colSpan > 1) return

      const headerRow = thead.querySelector("tr:not(.app-table-filter-row)")
      const ths = headerRow ? Array.from(headerRow.querySelectorAll("th")) : []
      const actionColIdx = ths.findIndex((th) =>
        /^actions?$/i.test((th.textContent || "").trim()),
      )
      if (actionColIdx === -1) return
      const actionCell = row.children[actionColIdx]
      if (!actionCell) return
      const buttons = Array.from(actionCell.querySelectorAll("button, a")) as HTMLElement[]
      const primary =
        buttons.find((el) => /\b(detail|view|open|continue|inspect)\b/i.test(el.textContent || "")) ||
        (buttons.length === 1 ? buttons[0] : null)
      primary?.click()
    }

    syncActionColumn()
    tbody.addEventListener("click", onTbodyClick)
    const observer = new MutationObserver(syncActionColumn)
    observer.observe(tbody, { childList: true, subtree: true })
    return () => {
      tbody.removeEventListener("click", onTbodyClick)
      observer.disconnect()
    }
  }, [children, filtersOpen])

  // Locate the search input's flex row inside leading children so the Filter button sits inline with Search.
  React.useEffect(() => {
    if (!enableColumnFilters) {
      setSearchRowEl(null)
      setHasExistingFilterButton(false)
      return
    }
    const leadingEl = leadingRef.current
    if (!leadingEl) {
      setSearchRowEl(null)
      setHasExistingFilterButton(false)
      return
    }
    // If the caller's toolbar already renders its own Filter button, do not inject a duplicate.
    const existingFilter = Array.from(leadingEl.querySelectorAll("button")).some(
      (btn) => !btn.dataset.autoTableFilter && /^\s*filter(\s*\(\d+\)|\s+\d+)?\s*$/i.test(btn.textContent || ""),
    )
    setHasExistingFilterButton(existingFilter)
    if (existingFilter) {
      setSearchRowEl(null)
      return
    }
    const input = leadingEl.querySelector(
      'input[type="search"], input[type="text"], input:not([type])',
    ) as HTMLElement | null
    if (!input) {
      setSearchRowEl(null)
      return
    }
    // Walk up past the relative icon wrapper to the horizontal flex toolbar row.
    let target: HTMLElement | null = input.parentElement
    if (target && target !== leadingEl && target.classList.contains("relative")) {
      target = target.parentElement
    }
    if (target && target !== leadingEl && getComputedStyle(target).display.includes("flex")) {
      setSearchRowEl(target)
    } else {
      setSearchRowEl(null)
    }
  }, [enableColumnFilters, children])

  React.useEffect(() => {
    const root = leadingRef.current;
    if (!root) return;
    const applyOrder = () => orderListToolbar(root);
    applyOrder();
    const observer = new MutationObserver(applyOrder);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [children, searchRowEl]);

  const hasFilterableColumns =
    enableColumnFilters && !hasExistingFilterButton && columns.some((c) => c.filterable)
  const filterControls = hasFilterableColumns ? (
    <div className="flex shrink-0 items-center gap-2">
      <Button
        type="button"
        data-auto-table-filter="true"
        variant={filtersOpen || activeFilterCount > 0 ? "default" : "outline"}
        size="sm"
        className="h-9 gap-1.5 px-3"
        onClick={() => setFiltersOpen((open) => !open)}
        aria-pressed={filtersOpen}
      >
        <ListFilter className="size-3.5" />
        <span>Filter</span>
        {activeFilterCount > 0 ? (
          <span className="ml-0.5 rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[11px] leading-none font-semibold tabular-nums">
            {activeFilterCount}
          </span>
        ) : null}
      </Button>
      {activeFilterCount > 0 ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 px-3"
          onClick={() => setColumnFilters({})}
        >
          Clear
        </Button>
      ) : null}
    </div>
  ) : null

  const hasPanelHeader = Boolean(title || headerActions)
  const resolvedHeaderActions =
    hasPanelHeader && !searchRowEl ? (
      <div className="flex flex-wrap items-center gap-2" ref={(element) => orderListToolbar(element)}>
        {filterControls}
        {headerActions}
      </div>
    ) : (
      headerActions
    )

  // Separate leading tabs/toolbar children and trailing AdminTablePagination so only the table scrolls.
  const allChildren = React.Children.toArray(children)
  const tableIdx = allChildren.findIndex(
    (child) => React.isValidElement(child) && child.type === Table,
  )
  const leading = tableIdx > 0 ? allChildren.slice(0, tableIdx) : []
  const tabNodes: React.ReactNode[] = []
  const toolbarNodes: React.ReactNode[] = []
  for (const node of leading) {
    const typeName =
      React.isValidElement(node) && typeof node.type === "function"
        ? (node.type as { displayName?: string; name?: string }).displayName || node.type.name
        : ""
    if (
      React.isValidElement(node) &&
      (node.type === StatusFilterTabs ||
        node.type === WorkspaceTabs ||
        typeName === "StatusFilterTabs" ||
        typeName === "WorkspaceTabs")
    ) {
      tabNodes.push(node)
    } else {
      toolbarNodes.push(node)
    }
  }
  const rest = tableIdx > 0 ? allChildren.slice(tableIdx) : allChildren
  const liftedFooter: React.ReactNode[] = []
  const bodyChildren: React.ReactNode[] = []
  for (const child of rest) {
    if (!footer && React.isValidElement(child) && child.type === AdminTablePagination) {
      liftedFooter.push(child)
    } else {
      bodyChildren.push(child)
    }
  }
  const resolvedFooter = footer ?? (liftedFooter.length > 0 ? liftedFooter : null)

  const normalizedClassName = className
    ? className
        .replace(/(^|\s)min-h-\[20rem\](?=\s|$)/g, "$1min-h-0")
        .replace(/(^|\s)flex-1(?=\s|$)/g, "$1")
    : className

  const tablePanel = (
    <AdminPanel
      onBack={onBack}
      title={title}
      headerActions={resolvedHeaderActions}
      className={cn(
        "app-data-table-card flex min-h-0 flex-1 flex-col overflow-hidden",
        tabNodes.length === 0 && toolbarNodes.length === 0 ? normalizedClassName : undefined,
      )}
      contentClassName={cn("flex min-h-0 flex-col overflow-hidden p-0", contentClassName?.replace(/\bflex-1\b/g, ""))}
    >
      {!hasPanelHeader && !searchRowEl && filterControls ? (
        <div className="flex shrink-0 items-center justify-end border-b border-border/60 bg-muted/15 px-3 py-2">
          {filterControls}
        </div>
      ) : null}
      <div ref={wrapRef} className="app-data-table-wrap min-h-0 [overflow-anchor:none]">
        {bodyChildren.map((child) =>
          React.isValidElement(child) && child.type === Table
            ? React.cloneElement(child as React.ReactElement<{ className?: string }>, {
                className: cn("app-table-head-sticky", (child.props as { className?: string }).className),
              })
            : child,
        )}
      </div>
      {filtersOpen && theadEl && hasFilterableColumns
        ? createPortal(
            <tr className="app-table-filter-row border-b border-border/60 bg-muted/20">
              {columns.map((col, idx) => (
                <th key={idx} className="px-2 py-1.5 font-normal normal-case tracking-normal">
                  {col.filterable && /^status$/i.test(col.label.trim()) ? (
                    <AppSelect value={columnFilters[idx] || ""} onValueChange={(value) => setColumnFilters((prev) => ({ ...prev, [idx]: value }))} className="h-8 min-w-36 text-xs">
                      <option value="">All Statuses</option>
                      {Array.from(new Set(Array.from(tbodyEl?.querySelectorAll(":scope > tr") || []).filter((row) => row.children.length > 1).map((row) => (row.children[idx]?.textContent || "").trim()).filter(Boolean))).sort().map((status) => <option key={status} value={status}>{status}</option>)}
                    </AppSelect>
                  ) : col.filterable ? (
                    <Input
                      type="text"
                      value={columnFilters[idx] || ""}
                      onChange={(e) =>
                        setColumnFilters((prev) => ({ ...prev, [idx]: e.target.value }))
                      }
                      placeholder={`Filter ${toTitleCase(col.label)}`}
                      aria-label={`Filter ${toTitleCase(col.label)}`}
                      className="h-8 min-w-[7rem] text-xs font-normal shadow-none"
                    />
                  ) : null}
                </th>
              ))}
            </tr>,
            theadEl,
          )
        : null}
      {activeFilterCount > 0 && visibleRowCount === 0 && tbodyEl
        ? createPortal(
            <tr className="app-table-filter-empty-row">
              <td colSpan={Math.max(1, columns.length)} className="app-empty-state">
                No Data Found
              </td>
            </tr>,
            tbodyEl,
          )
        : null}
      {resolvedFooter ? (
        <ColumnFilterFooterContext.Provider
          value={{ active: activeFilterCount > 0, visibleCount: visibleRowCount }}
        >
          <div className="shrink-0">{resolvedFooter}</div>
        </ColumnFilterFooterContext.Provider>
      ) : null}
    </AdminPanel>
  )

  if (tabNodes.length === 0 && toolbarNodes.length === 0) {
    return tablePanel
  }

  return (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col gap-3", normalizedClassName)}>
      {tabNodes.length > 0 ? <div className="shrink-0">{tabNodes}</div> : null}
      {toolbarNodes.length > 0 ? (
        <div
          ref={leadingRef}
          className="app-list-toolbar !block min-w-0 shrink-0 !p-0 [&>*]:w-full [&>*]:border-b-0"
        >
          {toolbarNodes}
        </div>
      ) : null}
      {searchRowEl && filterControls ? createPortal(filterControls, searchRowEl) : null}
      {tablePanel}
    </div>
  )
}

export function AdminTableBodyRow({
  className,
  interactive = true,
  onClick,
  children,
  ...props
}: React.ComponentProps<"tr"> & { interactive?: boolean }) {
  return (
    <tr
      className={cn(
        interactive && "app-table-row-interactive",
        onClick && "cursor-pointer",
        className,
      )}
      onClick={onClick}
      {...props}
    >
      {children}
    </tr>
  )
}

export function AdminTablePagination({
  page,
  totalPages,
  total,
  pageSize = LIST_PAGE_SIZE,
  onPageChange,
  itemLabel = "Item",
  loading = false,
  selectedCount,
}: {
  page: number
  totalPages?: number
  total: number
  pageSize?: number
  onPageChange: (page: number) => void
  itemLabel?: string
  loading?: boolean
  selectedCount?: number
}) {
  const filterCtx = React.useContext(ColumnFilterFooterContext)
  const effectiveTotal = filterCtx?.active ? filterCtx.visibleCount : total
  const computedTotalPages =
    typeof totalPages === "number" && Number.isFinite(totalPages) && totalPages > 0
      ? totalPages
      : Math.max(1, Math.ceil(effectiveTotal / Math.max(1, pageSize || LIST_PAGE_SIZE)))
  const pages = filterCtx?.active ? 1 : Math.max(1, computedTotalPages)
  const showPaginationControls = !filterCtx?.active && effectiveTotal > 0 && pages > 1
  const singularLabel = toTitleCase(
    /(ss|us)$/i.test(itemLabel)
      ? itemLabel
      : itemLabel.replace(/ies$/i, "y").replace(/s$/i, ""),
  )

  return (
    <div className="app-list-pagination shrink-0">
      <span className="inline-flex min-w-[7.5rem] items-center gap-2">
        <span>
          {loading ? "" : effectiveTotal === 0 ? `0 ${singularLabel}` : `${effectiveTotal} ${singularLabel}`}
        </span>
        {!loading && selectedCount != null && selectedCount > 0 ? (
          <span className="font-medium text-foreground">{selectedCount} Selected</span>
        ) : null}
      </span>
      {showPaginationControls ? (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-2.5"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeft className="size-4" aria-hidden />
            Previous
          </Button>
          <span className="min-w-[5.5rem] px-2 text-center tabular-nums">
            Page {page} of {pages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-2.5"
            disabled={loading || page >= pages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  )
}
