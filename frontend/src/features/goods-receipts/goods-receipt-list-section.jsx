import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileUp,
  Plus,
  Search,
  Sheet,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
  LIST_PAGE_SIZE,
} from "@/components/layout/list-page-ui";
import { ListFilterToggleButton } from "@/components/common/common-list-view";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate } from "@/pages/workspace/workspace-shared";

import { parseTimestamp } from "@/features/inbound/inbound-shared";
import { downloadXlsx } from "@/utils/excel-export";
import { GoodsReceiptDetailView } from "./goods-receipt-detail-view";
import { GoodsReceiptFormView } from "./goods-receipt-form-view";

const compactCellClass = "py-2.5";

function formatFilterDate(value) {
  return value ? String(value).slice(0, 10) : "";
}

function escapeCsv(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

import { fuzzyMatch, fuzzyMatchFields } from "@/lib/fuzzy-search";

function matchesGoodsReceiptSearch(document, query) {
  return fuzzyMatchFields(
    [
      document.document_no,
      document.plant_code,
      document.warehouse_code,
      document.supplier_code,
      document.supplier_name,
      document.external_reference_no,
      ...(document.material_codes ?? []),
    ],
    query,
  );
}

function isoDay(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function GoodsReceiptToolbar({
  search,
  onSearchChange,
  filteredCount,
  totalCount,
  canCreate,
  working,
  importFile,
  importInputKey,
  onExport,
  onCreate,
  onDownloadTemplate,
  onImportFileChange,
  onImport,
  filtersOpen,
  activeFilterCount,
  onToggleFilters,
  onClearAllFilters,
}) {
  const importInputRef = useRef(null);

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border/60 px-4 py-3">
      <div className="relative min-w-[14rem] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />

        <Input
          type="text"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by GR No., Plant, Warehouse, Supplier, Line Item..."
          className="h-9 border-border/60 bg-background pr-8 pl-9 text-sm shadow-none"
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

      <ListFilterToggleButton
        open={filtersOpen}
        activeCount={activeFilterCount}
        onToggle={onToggleFilters}
      />

      {activeFilterCount > 0 || String(search || "").trim() ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 px-3"
          onClick={onClearAllFilters}
        >
          Clear
        </Button>
      ) : null}

      <input
        key={importInputKey}
        ref={importInputRef}
        type="file"
        accept=".xlsx,.csv"
        className="hidden"
        onChange={(event) =>
          onImportFileChange(event.target.files?.[0] ?? null)
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {importFile ? (
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 shadow-2xs">
            <FileSpreadsheet className="size-3.5 text-amber-700 shrink-0" />
            <span className="max-w-[150px] truncate" title={importFile.name}>
              {importFile.name}
            </span>
            <button
              type="button"
              onClick={() => onImportFileChange(null)}
              className="ml-0.5 rounded p-0.5 hover:bg-amber-200/80 text-amber-700"
              title="Cancel File Selection"
            >
              <X className="size-3" />
            </button>
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 text-xs bg-amber-600 hover:bg-amber-700 text-white shadow-none ml-1"
              onClick={onImport}
              disabled={!canCreate || working === "goods-receipt-import"}
            >
              {working === "goods-receipt-import" ? "Importing…" : "Run import"}
            </Button>
          </div>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 font-medium"
            >
              <SlidersHorizontal className="size-3.5 text-muted-foreground" aria-hidden />
              <span>Action</span>
              <ChevronDown className="size-3.5 text-muted-foreground opacity-70" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              onClick={onDownloadTemplate}
              disabled={working === "goods-receipt-template"}
              className="cursor-pointer gap-2 py-2 text-xs font-medium"
            >
              <Sheet className="size-4 text-emerald-600" />
              <span>Download Template</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => importInputRef.current?.click()}
              className="cursor-pointer gap-2 py-2 text-xs font-medium"
            >
              <FileUp className="size-4 text-blue-600" />
              <span>Import Excel</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onExport}
              className="cursor-pointer gap-2 py-2 text-xs font-medium"
            >
              <Download className="size-4 text-purple-600" />
              <span>Export Record</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {canCreate ? (
          <Button
            type="button"
            size="sm"
            className="h-9"
            onClick={onCreate}
            disabled={
              working === "goods-receipt-form-options" ||
              working === "goods-receipt-create"
            }
          >
            <Plus className="size-4" aria-hidden />
            {working === "goods-receipt-form-options" ? "Loading…" : "Create"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function GoodsReceiptListSection({
  embedded = true,
  loading = false,
  working,
  goodsReceipts,
  goodsReceiptItems,
  selectedGoodsReceipt,
  detailLoading,
  formMode,
  form,
  formLoadingOptions,
  plants,
  warehouses,
  suppliers,
  materials,
  activeWarehouseCode = "",
  getMatchedMaterial,
  importFile,
  importInputKey,
  importResult,
  canCreate = true,
  canEdit = false,
  onOpenDocument,
  onCloseDocument,
  onStartEdit,
  onStartCreate,
  onCloseForm,
  onSaveForm,
  onUpdateForm,
  onUpdateLine,
  onAddLine,
  onRemoveLine,
  onDownloadTemplate,
  onExport,
  onImportFileChange,
  onImport,
  onViewChange,
  initialFromDate = "",
  initialToDate = "",
  listPage,
  listTotal,
  listPageSize = LIST_PAGE_SIZE,
  onListPageChange,
}) {
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState(initialFromDate || "");
  const [toDate, setToDate] = useState(initialToDate || "");
  const [page, setPage] = useState(1);
  const pageSize = listPageSize || LIST_PAGE_SIZE;
  const serverPaged = typeof onListPageChange === "function";
  const activePage = serverPaged ? Math.max(1, Number(listPage) || 1) : page;

  useEffect(() => {
    if (!serverPaged) setPage(1);
  }, [search, fromDate, toDate, serverPaged]);

  useEffect(() => {
    if (initialFromDate !== undefined) setFromDate(initialFromDate || "");
    if (initialToDate !== undefined) setToDate(initialToDate || "");
  }, [initialFromDate, initialToDate]);

  const activeView = formMode
    ? formMode
    : selectedGoodsReceipt
      ?"detail"
      :"list";

  useEffect(() => {
    onViewChange?.(activeView);
  }, [activeView, onViewChange]);

  async function handleCreate() {
    try {
      await onStartCreate();
    } catch {
      // Parent shows flash message; stay on list.
    }
  }

  async function handleEdit(document) {
    try {
      await onStartEdit(document);
    } catch {
      // Parent shows flash message; stay on detail.
    }
  }

  async function handleSave() {
    try {
      await onSaveForm();
    } catch {
      // Stay on form when validation or API errors occur.
    }
  }

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [colFilters, setColFilters] = useState({
    grNo: "",
    postingDate: "",
    plant: "",
    warehouse: "",
    supplier: "",
  });

  const activeFilterCount = useMemo(() => {
    let count = Object.values(colFilters).filter((v) => String(v || "").trim()).length;
    if (fromDate) count += 1;
    if (toDate) count += 1;
    return count;
  }, [colFilters, fromDate, toDate]);

  const dateFilteredGoodsReceipts = useMemo(() => {
    const safeGoodsReceipts = Array.isArray(goodsReceipts) ? goodsReceipts : [];
    return safeGoodsReceipts.filter((doc) => {
      const day = isoDay(doc.posting_date || doc.document_date || doc.created_at || doc.date);
      if (fromDate && day && day < fromDate) return false;
      if (toDate && day && day > toDate) return false;
      if (colFilters.postingDate && day !== colFilters.postingDate) return false;
      if (colFilters.grNo && !fuzzyMatch(doc.document_no || "", colFilters.grNo)) return false;
      if (colFilters.plant && !fuzzyMatch(doc.plant_code || "", colFilters.plant)) return false;
      if (colFilters.warehouse && !fuzzyMatch(doc.warehouse_code || "", colFilters.warehouse)) return false;
      if (colFilters.supplier && !fuzzyMatch(`${doc.supplier_name || ""} ${doc.supplier_code || ""}`, colFilters.supplier)) return false;
      return true;
    });
  }, [goodsReceipts, fromDate, toDate, colFilters]);

  const filteredGoodsReceipts = useMemo(
    () => {
      return [...dateFilteredGoodsReceipts]
        .filter((document) => matchesGoodsReceiptSearch(document, search))
        .sort((left, right) => {
          const grTimeLeft =
            parseTimestamp(left?.posting_date) ||
            parseTimestamp(left?.document_date) ||
            parseTimestamp(left?.created_at);
          const grTimeRight =
            parseTimestamp(right?.posting_date) ||
            parseTimestamp(right?.document_date) ||
            parseTimestamp(right?.created_at);
          const grDiff = grTimeRight - grTimeLeft;
          if (grDiff !== 0) return grDiff;

          const createdTimeLeft = parseTimestamp(left?.created_at ?? left?.createdAt);
          const createdTimeRight = parseTimestamp(right?.created_at ?? right?.createdAt);
          const createdDiff = createdTimeRight - createdTimeLeft;
          if (createdDiff !== 0) return createdDiff;

          return (right?.document_no ??"").localeCompare(
            left?.document_no ??"",
            undefined,
            { numeric: true, sensitivity:"base" },
          );
        });
    },
    [dateFilteredGoodsReceipts, search],
  );

  const serverTotal = Number.isFinite(listTotal) ? listTotal : filteredGoodsReceipts.length;
  const totalPages = Math.max(
    1,
    Math.ceil((serverPaged ? serverTotal : filteredGoodsReceipts.length) / pageSize),
  );
  const paginatedGoodsReceipts = useMemo(() => {
    // Server already returned one page; only re-slice when using legacy client paging.
    if (serverPaged) return filteredGoodsReceipts;
    return filteredGoodsReceipts.slice((activePage - 1) * pageSize, activePage * pageSize);
  }, [filteredGoodsReceipts, activePage, pageSize, serverPaged]);

  function exportGoodsReceipts() {
    const headers = [
      "GR No.",
      "Posting Date",
      "PO Date",
      "Plant",
      "Warehouse",
      "Supplier",
      "PO No",
      "Total Items",
      "Open Items",
      "Material Summary",
    ];

    const rows = filteredGoodsReceipts.map((document) => [
      document.document_no,
      formatFilterDate(document.posting_date),
      formatFilterDate(document.document_date),
      document.plant_code ?? "",
      document.warehouse_code ?? "",
      document.supplier_code ?? document.supplier_name ?? "",
      document.external_reference_no ?? "",
      document.item_count,
      document.open_item_count,
      document.material_codes.join(" | "),
    ]);

    downloadXlsx(
      `goods-receipts-${new Date().toISOString().slice(0, 10)}.xlsx`,
      headers,
      rows,
      "Goods Receipts",
    );
  }

  if (formMode) {
    return (
      <GoodsReceiptFormView
        mode={formMode}
        working={
          working ==="goods-receipt-create" ||
          working ==="goods-receipt-update"
        }
        loadingOptions={formLoadingOptions}
        form={form}
        plants={plants}
        warehouses={warehouses}
        suppliers={suppliers}
        materials={materials}
        activeWarehouseCode={activeWarehouseCode}
        getMatchedMaterial={getMatchedMaterial}
        onBack={onCloseForm}
        onSubmit={handleSave}
        onUpdateForm={onUpdateForm}
        onUpdateLine={onUpdateLine}
        onAddLine={onAddLine}
        onRemoveLine={onRemoveLine}
      />
    );
  }

  if (selectedGoodsReceipt) {
    return (
      <GoodsReceiptDetailView
        document={selectedGoodsReceipt}
        items={goodsReceiptItems}
        loading={detailLoading}
        canEdit={canEdit}
        onBack={onCloseDocument}
        onEdit={() => void handleEdit(selectedGoodsReceipt)}
      />
    );
  }

  const listPanel = (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <GoodsReceiptToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filteredGoodsReceipts.length}
        totalCount={dateFilteredGoodsReceipts.length}
        canCreate={canCreate}
        working={working}
        importFile={importFile}
        importInputKey={importInputKey}
        onExport={onExport || exportGoodsReceipts}
        onCreate={() => void handleCreate()}
        onDownloadTemplate={onDownloadTemplate}
        onImportFileChange={onImportFileChange}
        onImport={onImport}
        filtersOpen={filtersOpen}
        activeFilterCount={activeFilterCount}
        onToggleFilters={() => setFiltersOpen((open) => !open)}
        onClearAllFilters={() => {
          setSearch("");
          setFromDate("");
          setToDate("");
          setColFilters({ grNo: "", postingDate: "", plant: "", warehouse: "", supplier: "" });
        }}
      />

      {importResult ? (
        <div className={cn(
          "border-b px-4 py-2 text-xs",
          importResult.summary.failed_count > 0
            ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
            : "border-border/60 bg-muted/20 text-muted-foreground"
        )}>
          Import result: {importResult.summary.success_count} succeeded,{" "}
          {importResult.summary.failed_count} failed out of{" "}
          {importResult.summary.total_rows} rows.
          {importResult.summary.failed_count > 0 && importResult.errors?.[0]
            ? ` (${importResult.errors[0].message})`
            : importResult.summary.failed_count
            ? " The error file has those columns in red on the errors sheet."
            : ""}
        </div>
      ) : null}

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>GR No.</AdminTableHeadCell>
            <AdminTableHeadCell>Posting Date</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Supplier</AdminTableHeadCell>
            <AdminTableHeadCell>Line Item</AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
          {filtersOpen ? (
            <tr className="border-b border-border/60 bg-muted/20">
              <th className="px-3 py-2 xl:px-5" />
              <th className="px-3 py-2 font-normal normal-case tracking-normal xl:px-5">
                <Input
                  type="text"
                  value={colFilters.grNo}
                  onChange={(e) => setColFilters((prev) => ({ ...prev, grNo: e.target.value }))}
                  placeholder="GR No."
                  className="h-8 min-w-[7rem] text-xs font-normal shadow-none"
                />
              </th>
              <th className="px-3 py-2 font-normal normal-case tracking-normal xl:px-5">
                <Input
                  type="date"
                  pastDatesOnly
                  value={colFilters.postingDate}
                  onChange={(e) => setColFilters((prev) => ({ ...prev, postingDate: e.target.value }))}
                  aria-label="Filter Posting Date"
                  className="h-8 min-w-[8rem] text-xs font-normal shadow-none"
                />
              </th>
              <th className="px-3 py-2 font-normal normal-case tracking-normal xl:px-5">
                <Input
                  type="text"
                  value={colFilters.plant}
                  onChange={(e) => setColFilters((prev) => ({ ...prev, plant: e.target.value }))}
                  placeholder="Plant"
                  className="h-8 min-w-[6rem] text-xs font-normal shadow-none"
                />
              </th>
              <th className="px-3 py-2 font-normal normal-case tracking-normal xl:px-5">
                <Input
                  type="text"
                  value={colFilters.warehouse}
                  onChange={(e) => setColFilters((prev) => ({ ...prev, warehouse: e.target.value }))}
                  placeholder="Warehouse"
                  className="h-8 min-w-[6rem] text-xs font-normal shadow-none"
                />
              </th>
              <th className="px-3 py-2 font-normal normal-case tracking-normal xl:px-5">
                <Input
                  type="text"
                  value={colFilters.supplier}
                  onChange={(e) => setColFilters((prev) => ({ ...prev, supplier: e.target.value }))}
                  placeholder="Supplier"
                  className="h-8 min-w-[7rem] text-xs font-normal shadow-none"
                />
              </th>
              <th className="px-3 py-2 xl:px-5" />
              <th className="px-3 py-2 xl:px-5" />
            </tr>
          ) : null}
        </TableHeader>
        <TableBody>
          {loading ? (
            <AdminTableEmptyRow colSpan={8}>
              <PageLoader className="min-h-32" />
            </AdminTableEmptyRow>
          ) : paginatedGoodsReceipts.length ? (
            paginatedGoodsReceipts.map((document, idx) => (
              <AdminTableBodyRow
                key={document.id}
                interactive={false}
              >
                <AdminTableCell className={cn(compactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                  {(activePage - 1) * pageSize + idx + 1}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-foreground")}>
                  {document.document_no}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-foreground")}>
                  {formatDate(document.posting_date)}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-foreground")}>
                  {document.plant_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-foreground")}>
                  {document.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "max-w-[12rem] truncate text-sm font-normal text-foreground")}>
                  {document.supplier_name || document.supplier_code || "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-foreground tabular-nums")}>
                  {document.item_count}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "w-16")}>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-7 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDocument?.(document);
                    }}
                  >
                    Detail
                  </Button>
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={8}>
              {goodsReceipts.length
                ? "No Matching Goods Receipt"
                : "No Goods Receipt Found"}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={activePage}
        totalPages={totalPages}
        total={serverPaged ? serverTotal : filteredGoodsReceipts.length}
        pageSize={pageSize}
        itemLabel="Goods Receipt"
        loading={loading}
        onPageChange={(nextPage) => {
          if (serverPaged) onListPageChange?.(nextPage);
          else setPage(nextPage);
        }}
      />
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}
    </div>
  );
}
