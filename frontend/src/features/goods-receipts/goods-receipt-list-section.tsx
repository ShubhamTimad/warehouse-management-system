import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Download, FileUp, Plus, Search, Sheet } from "lucide-react";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, parseQuantityValue, StatusBadge } from "@/pages/workspace/workspace-shared";
import type {
  GoodsReceiptFormBinPublic,
  GoodsReceiptFormMaterialPublic,
  GoodsReceiptFormPlantPublic,
  GoodsReceiptFormSupplierPublic,
  GoodsReceiptFormWarehousePublic,
  ImportResult,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
} from "../../types/api";
import { GoodsReceiptDetailView } from "./goods-receipt-detail-view";
import { GoodsReceiptFormView } from "./goods-receipt-form-view";
import type {
  GoodsReceiptFormMode,
  GoodsReceiptFormState,
  GoodsReceiptLineDraft,
  GoodsReceiptView,
} from "./goods-receipt-types";

export type { GoodsReceiptView };

const compactCellClass = "py-2.5";

function formatFilterDate(value: string | null | undefined): string {
  return value ? String(value).slice(0, 10) : "";
}

function formatQuantityDisplay(quantity: string, uom: string | null): string {
  const parsed = parseQuantityValue(quantity);
  const formatted = Number.isInteger(parsed)
    ? parsed.toLocaleString()
    : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });

  if (!uom) {
    return formatted;
  }
  return `${formatted} ${uom}`;
}

function escapeCsv(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function matchesGoodsReceiptSearch(document: WarehouseDocumentPublic, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;

  return (
    document.document_no.toLowerCase().includes(normalized) ||
    (document.plant_code ?? "").toLowerCase().includes(normalized) ||
    (document.warehouse_code ?? "").toLowerCase().includes(normalized) ||
    (document.supplier_code ?? "").toLowerCase().includes(normalized) ||
    (document.supplier_name ?? "").toLowerCase().includes(normalized) ||
    (document.external_reference_no ?? "").toLowerCase().includes(normalized) ||
    document.status.toLowerCase().includes(normalized) ||
    document.material_codes.some((code) => code.toLowerCase().includes(normalized))
  );
}

interface GoodsReceiptListSectionProps {
  embedded?: boolean;
  working: string | null;
  goodsReceipts: WarehouseDocumentPublic[];
  goodsReceiptItems: WarehouseDocumentItemPublic[];
  selectedGoodsReceipt: WarehouseDocumentPublic | null;
  detailLoading: boolean;
  formMode: GoodsReceiptFormMode | null;
  form: GoodsReceiptFormState;
  formLoadingOptions: boolean;
  plants: GoodsReceiptFormPlantPublic[];
  warehouses: GoodsReceiptFormWarehousePublic[];
  suppliers: GoodsReceiptFormSupplierPublic[];
  materials: GoodsReceiptFormMaterialPublic[];
  bins: GoodsReceiptFormBinPublic[];
  getMatchedMaterial: (code: string) => GoodsReceiptFormMaterialPublic | undefined;
  importFile: File | null;
  importInputKey: number;
  importResult: ImportResult | null;
  canCreate?: boolean;
  onOpenDocument: (document: WarehouseDocumentPublic) => void | Promise<void>;
  onCloseDocument: () => void;
  onStartEdit: (document: WarehouseDocumentPublic) => void | Promise<void>;
  onStartCreate: () => void | Promise<void>;
  onCloseForm: () => void;
  onSaveForm: () => void | Promise<void>;
  onUpdateForm: <K extends keyof GoodsReceiptFormState>(key: K, value: GoodsReceiptFormState[K]) => void;
  onUpdateLine: (rowKey: string, field: keyof GoodsReceiptLineDraft, value: string | boolean) => void;
  onAddLine: () => void;
  onRemoveLine: (rowKey: string) => void;
  onDownloadTemplate: () => void;
  onImportFileChange: (file: File | null) => void;
  onImport: () => void;
  onViewChange?: (view: GoodsReceiptView) => void;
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
}: {
  search: string;
  onSearchChange: (value: string) => void;
  filteredCount: number;
  totalCount: number;
  canCreate: boolean;
  working: string | null;
  importFile: File | null;
  importInputKey: number;
  onExport: () => void;
  onCreate: () => void;
  onDownloadTemplate: () => void;
  onImportFileChange: (file: File | null) => void;
  onImport: () => void;
}) {
  const importInputRef = useRef<HTMLInputElement>(null);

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
          placeholder="Search GR no., supplier, plant, or warehouse"
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {filteredCount === totalCount ? `${totalCount} records` : `${filteredCount} / ${totalCount}`}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-9" onClick={onDownloadTemplate} disabled={working === "goods-receipt-template"}>
          <Sheet className="size-4" aria-hidden />
          Template
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          onClick={() => importInputRef.current?.click()}
        >
          <FileUp className="size-4" aria-hidden />
          {importFile ? importFile.name.slice(0, 18) : "Import"}
        </Button>
        <input
          key={importInputKey}
          ref={importInputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(event) => onImportFileChange(event.target.files?.[0] ?? null)}
        />
        {importFile ? (
          <Button
            type="button"
            size="sm"
            className="h-9"
            onClick={onImport}
            disabled={!canCreate || working === "goods-receipt-import"}
          >
            {working === "goods-receipt-import" ? "Importing…" : "Run import"}
          </Button>
        ) : null}
        <Button type="button" variant="outline" size="sm" className="h-9" onClick={onExport}>
          <Download className="size-4" aria-hidden />
          Export
        </Button>
        {canCreate ? (
          <Button
            type="button"
            size="sm"
            className="h-9"
            onClick={onCreate}
            disabled={working === "goods-receipt-form-options" || working === "goods-receipt-create"}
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
  bins,
  getMatchedMaterial,
  importFile,
  importInputKey,
  importResult,
  canCreate = true,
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
  onImportFileChange,
  onImport,
  onViewChange,
}: GoodsReceiptListSectionProps) {
  const [search, setSearch] = useState("");

  const activeView: GoodsReceiptView = formMode
    ? formMode
    : selectedGoodsReceipt
      ? "detail"
      : "list";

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

  async function handleEdit(document: WarehouseDocumentPublic) {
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

  const filteredGoodsReceipts = useMemo(
    () =>
      [...goodsReceipts]
        .filter((document) => matchesGoodsReceiptSearch(document, search))
        .sort((left, right) => right.document_no.localeCompare(left.document_no)),
    [goodsReceipts, search],
  );

  function exportGoodsReceipts() {
    const headers = [
      "GR No",
      "Posting Date",
      "Document Date",
      "Plant",
      "Warehouse",
      "Supplier",
      "PO No",
      "Total Items",
      "Open Items",
      "Total Qty",
      "Movement Codes",
      "Material Summary",
      "Status",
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
      formatQuantityDisplay(document.total_quantity, document.quantity_uom),
      document.movement_codes.join(" | "),
      document.material_codes.join(" | "),
      document.status,
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => escapeCsv(cell)).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `goods-receipts-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (formMode) {
    return (
      <GoodsReceiptFormView
        mode={formMode}
        working={working === "goods-receipt-create" || working === "goods-receipt-update"}
        loadingOptions={formLoadingOptions}
        form={form}
        plants={plants}
        warehouses={warehouses}
        suppliers={suppliers}
        materials={materials}
        bins={bins}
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
        canEdit={canCreate}
        onBack={onCloseDocument}
        onEdit={() => void handleEdit(selectedGoodsReceipt)}
      />
    );
  }

  const listPanel = (
    <AdminDataTable className="min-h-[20rem] flex-1" contentClassName="flex min-h-0 flex-1 flex-col">
      <GoodsReceiptToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filteredGoodsReceipts.length}
        totalCount={goodsReceipts.length}
        canCreate={canCreate}
        working={working}
        importFile={importFile}
        importInputKey={importInputKey}
        onExport={exportGoodsReceipts}
        onCreate={() => void handleCreate()}
        onDownloadTemplate={onDownloadTemplate}
        onImportFileChange={onImportFileChange}
        onImport={onImport}
      />

      {importResult ? (
        <div className="border-b border-border/60 bg-muted/20 px-4 py-2 text-xs text-muted-foreground">
          Import result: {importResult.summary.success_count} succeeded, {importResult.summary.failed_count} failed out of{" "}
          {importResult.summary.total_rows} rows.
        </div>
      ) : null}

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>GR no.</AdminTableHeadCell>
            <AdminTableHeadCell>Posting date</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Supplier</AdminTableHeadCell>
            <AdminTableHeadCell>PO reference</AdminTableHeadCell>
            <AdminTableHeadCell className="text-right">Items</AdminTableHeadCell>
            <AdminTableHeadCell className="text-right">Total qty</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="w-10">
              <span className="sr-only">Open</span>
            </AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredGoodsReceipts.length ? (
            filteredGoodsReceipts.map((document) => (
              <AdminTableBodyRow key={document.id} onClick={() => void onOpenDocument(document)}>
                <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>
                  {document.document_no}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-muted-foreground")}>
                  {formatDate(document.posting_date)}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-muted-foreground")}>
                  {document.plant_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-muted-foreground")}>
                  {document.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "max-w-[12rem] truncate")}>
                  {document.supplier_name || document.supplier_code || "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "font-mono text-xs text-muted-foreground")}>
                  {document.external_reference_no ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-right tabular-nums")}>
                  {document.item_count}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-right tabular-nums font-medium")}>
                  {formatQuantityDisplay(document.total_quantity, document.quantity_uom)}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <StatusBadge status={document.status} />
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "w-10 text-muted-foreground/50")}>
                  <ChevronRight className="ml-auto size-4" aria-hidden />
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={10}>
              {goodsReceipts.length ? "No matching goods receipts." : "No goods receipts yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? listPanel : <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>}
    </div>
  );
}
