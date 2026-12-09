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
  ListPageHeader,
} from "@/components/layout/list-page-ui";
import {
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MaterialMasterCreateView } from "@/features/materials/material-master-create-view";
import { MaterialMasterDetailView } from "@/features/materials/material-master-detail-view";
import {
  downloadMaterialImportTemplate,
  importMaterials,
  downloadMaterialExport,
  materialToFormState,
} from "@/features/materials/material-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { downloadBlob, renderError } from "@/pages/workspace/workspace-helpers";
import { formatUomDisplay } from "@/pages/workspace/workspace-shared";

const compactCellClass ="!h-auto !min-h-0 !py-2.5 !align-middle";
const compactHeadClass ="!h-auto !py-2.5 !align-middle !text-[13px] !tracking-[0.04em]";
const materialColClass = "min-w-[180px] w-[22%]";
const descriptionColClass = "min-w-[260px] w-[32%]";
const availableQtyColClass = "min-w-[120px] w-[14%] !px-2";
const reorderColClass = "min-w-[120px] w-[14%] !px-2";
const statusColClass = "min-w-[130px] w-[13%] !px-2";
const openColClass = "w-12 !px-2 text-right";

function formatQty(value) {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function materialStockStatus(inventoryQty, reorderLevel) {
  const qty = Number(inventoryQty) || 0;
  const hasReorder = reorderLevel != null && reorderLevel !== "";
  const reorder = hasReorder ? Number(reorderLevel) : null;

  if (qty <= 0) return "Out of Stock";
  if (hasReorder && qty <= reorder) return "Low Stock";
  return "Sufficient Stock";
}

function getMaterialInventoryQty(materialCode, inventoryByMaterialCode) {
  if (!inventoryByMaterialCode || !materialCode) return 0;
  if (typeof inventoryByMaterialCode.get === "function") {
    return inventoryByMaterialCode.get(materialCode) ?? 0;
  }
  if (typeof inventoryByMaterialCode === "object") {
    return inventoryByMaterialCode[materialCode] ?? 0;
  }
  return 0;
}

function getMaterialStockInfo(material, inventoryByMaterialCode) {
  if (material && material.available_qty !== undefined && material.available_qty !== null) {
    const qty = Number(material.available_qty) || 0;
    const status = material.stock_status || materialStockStatus(qty, material.reorder_level);
    return { qty, status };
  }
  const qty = getMaterialInventoryQty(material?.material_code, inventoryByMaterialCode);
  const status = materialStockStatus(qty, material?.reorder_level);
  return { qty, status };
}

function matchesMaterialSearch(material, query, inventoryByMaterialCode) {
  const normalized = (query || "").trim().toLowerCase();
  if (!normalized) return true;

  const inventoryQty = getMaterialInventoryQty(material.material_code, inventoryByMaterialCode);
  const reorderValue = material.reorder_level;
  const status = materialStockStatus(inventoryQty, reorderValue).toLowerCase();

  const isOutOfStock = status === "out of stock";
  const isLowStock = status === "low stock";
  const isSufficientStock = status === "sufficient stock";

  const code = (material.material_code || "").toLowerCase();
  const name = (material.material_name || "").toLowerCase();
  const desc = (material.material_description || "").toLowerCase();
  const group = (material.material_group || "").toLowerCase();
  const uom = (material.base_uom || "").toLowerCase();
  const activeStatus = material.is_active === false ? "inactive" : "active";
  const trackingStatus = material.is_serial_managed
    ? "serial managed serial"
    : material.is_batch_managed
      ? "batch managed batch"
      : "";

  if (
    code.includes(normalized) ||
    name.includes(normalized) ||
    desc.includes(normalized) ||
    group.includes(normalized) ||
    uom.includes(normalized) ||
    status.includes(normalized) ||
    activeStatus.includes(normalized) ||
    trackingStatus.includes(normalized)
  ) {
    return true;
  }

  // Common user search queries for stock status
  if (normalized === "in stock" || normalized === "instock") {
    return isSufficientStock || isLowStock;
  }
  if (normalized === "out of stock" || normalized === "outofstock" || (normalized === "out" && isOutOfStock)) {
    return isOutOfStock;
  }
  if (normalized === "low stock" || normalized === "lowstock" || (normalized === "low" && isLowStock)) {
    return isLowStock;
  }
  if (normalized === "sufficient" || normalized === "sufficient stock" || (normalized === "stock" && isSufficientStock)) {
    return isSufficientStock;
  }

  return false;
}

function MaterialToolbar({
  search,
  onSearchChange,
  filteredCount,
  totalCount,
  canCreate,
  importFile,
  importInputRef,
  importInputKey,
  onImportFileChange,
  onImport,
  isImporting,
  onDownloadTemplate,
  onExport,
  onCreate,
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
          placeholder="Search by Material Code, Material Description, Status..."
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>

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
              title="Cancel file selection"
            >
              <X className="size-3" />
            </button>
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 text-xs bg-amber-600 hover:bg-amber-700 text-white shadow-none ml-1"
              onClick={onImport}
              disabled={!canCreate || isImporting}
            >
              {isImporting ? "Importing…" : "Run import"}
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
              <span>Export Records</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {canCreate && onCreate ? (
          <Button type="button" size="sm" className="h-9" onClick={onCreate}>
            <Plus className="size-4" aria-hidden />
            Create
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function MaterialMasterSection({
  working,
  materials = [],
  inventoryByMaterialCode = new Map(),
  materialForm,
  emptyMaterialForm,
  selectedMaterial,
  selectedMaterialQuants,
  selectedMaterialGoodsReceipts,
  selectedMaterialMovementHistory,
  detailLoading,
  goodsReceiptsLoading,
  movementHistoryLoading,
  canCreate = true,
  embedded = false,
  initialTab = "ALL",
  initialStatusFilter,
  navResetKey,
  listLoading = false,
  stockSummary = null,
  onFilterChange = null,
  setMaterialForm,
  onOpenMaterial,
  onCloseMaterial,
  onCreateMaterial,
  onUpdateMaterial,
  onExportMaterials,
  onReloadMaterials,
  onViewChange,
}) {
  const parseTabId = (tab) => {
    if (!tab) return "ALL";
    const upper = String(tab).trim().toUpperCase();
    if (upper === "OUT" || upper === "OUT_OF_STOCK" || upper.includes("OUT")) return "OUT";
    if (upper === "LOW" || upper === "LOW_STOCK" || upper.includes("LOW")) return "LOW";
    if (upper === "SUFFICIENT" || upper === "SUFFICIENT_STOCK" || upper.includes("SUFFICIENT")) return "SUFFICIENT";
    return "ALL";
  };

  const activeInitialTab = initialStatusFilter || initialTab;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(() => parseTabId(activeInitialTab));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    if (activeInitialTab) {
      setStatusFilter(parseTabId(activeInitialTab));
    }
  }, [activeInitialTab, navResetKey]);

  const lastDispatchedFilterRef = useRef({ stockStatus: null, search: null });
  useEffect(() => {
    if (!onFilterChange) return;
    const normalizedSearch = search.trim();
    const delayMs = normalizedSearch !== (lastDispatchedFilterRef.current.search ?? "") ? 200 : 0;
    const timer = setTimeout(() => {
      if (
        lastDispatchedFilterRef.current.stockStatus === statusFilter &&
        lastDispatchedFilterRef.current.search === normalizedSearch
      ) {
        return;
      }
      lastDispatchedFilterRef.current = { stockStatus: statusFilter, search: normalizedSearch };
      onFilterChange({ stockStatus: statusFilter, search: normalizedSearch });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [onFilterChange, statusFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  const importInputRef = useRef(null);
  const [importFile, setImportFile] = useState(null);
  const [importInputKey, setImportInputKey] = useState(0);
  const [importResult, setImportResult] = useState(null);
  const [isImporting, setIsImporting] = useState(false);

  async function handleDownloadTemplate() {
    try {
      const blob = await downloadMaterialImportTemplate();
      downloadBlob(blob, "material_import_template.xlsx");
    } catch (err) {
      toast.error(renderError(err, "Failed to download material import template."));
    }
  }

  async function handleImport() {
    if (!importFile) return;
    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", importFile);
      const result = await importMaterials(formData);
      setImportResult(result);

      if (result?.error_workbook_base64) {
        const binary = atob(result.error_workbook_base64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }
        downloadBlob(
          new Blob([bytes], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }),
          "material_import_errors.xlsx",
        );
      }

      const failed = Number(result?.summary?.failed_count || 0);
      const succeeded = Number(result?.summary?.success_count || 0);
      if (failed > 0) {
        const firstError = result?.errors?.[0]?.message;
        toast.error(
          firstError
            ? `Import failed: ${firstError}${result.errors.length > 1 ? ` (+${result.errors.length - 1} more)` : ""}`
            : `${failed} row${failed === 1 ? "" : "s"} failed. The error file marks those columns in red.`,
          { duration: 8000 },
        );
      } else {
        toast.success(
          succeeded
            ? `${succeeded} material${succeeded === 1 ? "" : "s"} imported successfully.`
            : "No materials were imported.",
        );
      }

      onReloadMaterials?.();
      setImportFile(null);
      setImportInputKey((c) => c + 1);
    } catch (err) {
      toast.error(renderError(err, "Import failed."));
    } finally {
      setIsImporting(false);
    }
  }

  async function handleExport() {
    try {
      const blob = await downloadMaterialExport();
      downloadBlob(blob, `materials-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      if (onExportMaterials) {
        onExportMaterials();
      } else {
        toast.error(renderError(err, "Failed to export materials."));
      }
    }
  }

  const activeView = isCreating
    ?"create"
    : isEditing && selectedMaterial
      ?"edit"
      : selectedMaterial
        ?"detail"
        :"list";

  useEffect(() => {
    onViewChange?.(activeView);
  }, [activeView, onViewChange]);

  const statusCounts = useMemo(() => {
    if (stockSummary && typeof stockSummary.all === "number") {
      return {
        all: stockSummary.all,
        sufficient: stockSummary.sufficient ?? 0,
        low: stockSummary.low ?? 0,
        out: stockSummary.out ?? 0,
      };
    }
    let sufficient = 0;
    let low = 0;
    let out = 0;
    for (const m of materials) {
      const { status: stat } = getMaterialStockInfo(m, inventoryByMaterialCode);
      if (stat === "Out of Stock") out++;
      else if (stat === "Low Stock") low++;
      else sufficient++;
    }
    return {
      all: materials.length,
      sufficient,
      low,
      out,
    };
  }, [materials, inventoryByMaterialCode, stockSummary]);

  const filteredMaterials = useMemo(() => {
    if (onFilterChange) {
      return [...materials].sort((left, right) =>
        left.material_code.localeCompare(right.material_code),
      );
    }
    return [...materials]
      .filter((material) => {
        const { status } = getMaterialStockInfo(material, inventoryByMaterialCode);

        if (statusFilter === "SUFFICIENT" && status !== "Sufficient Stock") return false;
        if (statusFilter === "LOW" && status !== "Low Stock") return false;
        if (statusFilter === "OUT" && status !== "Out of Stock") return false;

        return matchesMaterialSearch(material, search, inventoryByMaterialCode);
      })
      .sort((left, right) =>
        left.material_code.localeCompare(right.material_code),
      );
  }, [materials, search, statusFilter, inventoryByMaterialCode, onFilterChange]);

  const totalPages = Math.max(1, Math.ceil(filteredMaterials.length / pageSize));
  const paginatedMaterials = useMemo(() => {
    return filteredMaterials.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredMaterials, page, pageSize]);

  const existingCodes = useMemo(() => {
    return new Set(
      materials
        .map((m) => String(m.material_code || "").trim().toUpperCase())
        .filter(Boolean),
    );
  }, [materials]);

  function openCreatePage() {
    setMaterialForm(emptyMaterialForm);
    setIsCreating(true);
  }

  function closeCreatePage() {
    setIsCreating(false);
    setMaterialForm(emptyMaterialForm);
  }

  function openEditPage() {
    if (!selectedMaterial) return;
    setMaterialForm(materialToFormState(selectedMaterial));
    setIsEditing(true);
  }

  function closeEditPage() {
    setIsEditing(false);
    setMaterialForm(emptyMaterialForm);
  }

  async function handleCreate() {
    try {
      await onCreateMaterial();
      setIsCreating(false);
    } catch {
      // Stay on create page when validation or API errors occur.
    }
  }

  async function handleUpdate() {
    try {
      await onUpdateMaterial();
      setIsEditing(false);
    } catch {
      // Stay on edit page when validation or API errors occur.
    }
  }

  if (isCreating) {
    return (
      <MaterialMasterCreateView
        working={working === "create-material" || working === "material-create"}
        materialForm={materialForm}
        setMaterialForm={setMaterialForm}
        onBack={closeCreatePage}
        onSubmit={handleCreate}
        existingCodes={existingCodes}
      />
    );
  }

  if (isEditing && selectedMaterial) {
    return (
      <MaterialMasterCreateView
        mode="edit"
        working={
          working === "update-material" ||
          working === "save-material" ||
          working === "material-update"
        }
        materialForm={materialForm}
        setMaterialForm={setMaterialForm}
        onBack={closeEditPage}
        onSubmit={handleUpdate}
        existingCodes={existingCodes}
      />
    );
  }

  if (selectedMaterial) {
    return (
      <MaterialMasterDetailView
        material={selectedMaterial}
        quants={selectedMaterialQuants}
        goodsReceipts={selectedMaterialGoodsReceipts}
        movementHistory={selectedMaterialMovementHistory}
        loading={detailLoading}
        goodsReceiptsLoading={goodsReceiptsLoading}
        movementHistoryLoading={movementHistoryLoading}
        canEdit={canCreate}
        onBack={onCloseMaterial}
        onEdit={openEditPage}
      />
    );
  }

  const listPanel = (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {[
            { id: "ALL", label: "All", count: statusCounts.all },
            { id: "SUFFICIENT", label: "Sufficient Stock", count: statusCounts.sufficient },
            { id: "LOW", label: "Low Stock", count: statusCounts.low },
            { id: "OUT", label: "Out of Stock", count: statusCounts.out },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  isActive
                    ? "bg-background text-foreground shadow-sm border border-border/80"
                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 text-[10px] font-medium",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <MaterialToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filteredMaterials.length}
        totalCount={materials.length}
        canCreate={canCreate}
        importFile={importFile}
        importInputRef={importInputRef}
        importInputKey={importInputKey}
        onImportFileChange={setImportFile}
        onImport={handleImport}
        isImporting={isImporting}
        onDownloadTemplate={handleDownloadTemplate}
        onExport={handleExport}
        onCreate={openCreatePage}
      />

      {importResult ? (
        <div
          className={cn(
            "border-b px-4 py-2 text-xs",
            importResult.summary?.failed_count > 0
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
              : "border-border/60 bg-muted/20 text-muted-foreground",
          )}
        >
          Import result: {importResult.summary?.success_count ?? 0} succeeded,{" "}
          {importResult.summary?.failed_count ?? 0} failed out of{" "}
          {importResult.summary?.total_rows ?? 0} rows.
          {importResult.summary?.failed_count > 0 && importResult.errors?.[0]
            ? ` (${importResult.errors[0].message})`
            : importResult.summary?.failed_count
            ? " The error file has those columns in red on the errors sheet."
            : ""}
        </div>
      ) : null}

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell
              className={cn(compactHeadClass, "w-14")}
            >
              Sr. No.
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, materialColClass)}
            >
              Material Code
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, descriptionColClass)}
            >
              Material Description
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, availableQtyColClass, "!text-left")}
            >
              Available Qty
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, reorderColClass)}
            >
              Reorder Value
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, statusColClass)}
            >
              Status
            </AdminTableHeadCell>

            <AdminTableHeadCell className={cn(compactHeadClass, openColClass)}>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {listLoading ? (
            Array.from({ length: 5 }).map((_, rowIdx) => (
              <AdminTableBodyRow key={`loading-${rowIdx}`} interactive={false}>
                <AdminTableCell className={cn(compactCellClass, "w-14")}>
                  <div className="h-3.5 w-6 animate-pulse rounded bg-muted" />
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, materialColClass)}>
                  <div className="flex items-center gap-2.5">
                    <div className="size-7 shrink-0 animate-pulse rounded-md bg-muted" />
                    <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
                  </div>
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, descriptionColClass)}>
                  <div className="h-3.5 w-44 animate-pulse rounded bg-muted" />
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, availableQtyColClass)}>
                  <div className="h-3.5 w-16 animate-pulse rounded bg-muted" />
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, reorderColClass)}>
                  <div className="h-3.5 w-16 animate-pulse rounded bg-muted" />
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, statusColClass)}>
                  <div className="h-5 w-24 animate-pulse rounded-full bg-muted" />
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, openColClass)}>
                  <div className="ml-auto h-7 w-14 animate-pulse rounded-md bg-muted" />
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : filteredMaterials.length ? (
            paginatedMaterials.map((material, idx) => {
              const { qty: inventoryQty, status } = getMaterialStockInfo(
                material,
                inventoryByMaterialCode,
              );
              const reorderValue = material.reorder_level;
              const isOutOfStock = status === "Out of Stock";
              const isLowStock = status === "Low Stock";

              return (
                <AdminTableBodyRow
                  key={material.id}
                  interactive={false}
                >
                  <AdminTableCell
                    className={cn(compactCellClass, "w-14 font-mono text-xs text-muted-foreground")}
                  >
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      materialColClass, "text-sm font-medium text-slate-800 dark:text-slate-100",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      {material.image_url ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImage({
                              src: material.image_url,
                              title: material.material_code,
                              subtitle: material.material_name,
                            });
                          }}
                          title="Click to enlarge image"
                          className="size-7 shrink-0 overflow-hidden rounded-md border border-border/80 transition-all hover:scale-110 hover:ring-2 hover:ring-primary/50 cursor-pointer"
                        >
                          <img
                            src={material.image_url}
                            alt=""
                            className="size-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted/40 text-muted-foreground border border-border/50 text-[10px] font-semibold">
                          {material.material_code.slice(0, 2)}
                        </div>
                      )}
                      <span className="whitespace-nowrap text-sm font-medium text-slate-900 dark:text-slate-100">{material.material_code}</span>
                    </div>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      descriptionColClass, "truncate text-sm font-medium text-slate-800 dark:text-slate-100",
                    )}
                  >
                    {material.material_name}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      availableQtyColClass, "tabular-nums text-sm font-medium text-slate-800 dark:text-slate-100",
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{formatQty(inventoryQty)}</span>
                      {material.base_uom ? (
                        <span className="text-xs font-normal text-muted-foreground">
                          {formatUomDisplay(material.base_uom)}
                        </span>
                      ) : null}
                    </div>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      reorderColClass, "tabular-nums text-sm font-medium text-slate-800 dark:text-slate-100",
                    )}
                  >
                    {reorderValue != null && reorderValue !== "" ? (
                      <div className="flex items-center gap-1.5">
                        <span>{formatQty(Number(reorderValue))}</span>
                        {material.base_uom ? (
                          <span className="text-xs font-normal text-muted-foreground">
                            {formatUomDisplay(material.base_uom)}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, statusColClass)}
                  >
                    {isOutOfStock ? (
                      <AdminPillBadge tone="danger">Out of Stock</AdminPillBadge>
                    ) : isLowStock ? (
                      <AdminPillBadge tone="warning">Low Stock</AdminPillBadge>
                    ) : (
                      <AdminPillBadge tone="success">
                        Sufficient Stock
                      </AdminPillBadge>
                    )}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, openColClass)}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={() => onOpenMaterial(material)}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              );
            })
          ) : (
            <AdminTableEmptyRow colSpan={7}>
              {materials.length || statusCounts.all > 0
                ? "No matching materials."
                : "No materials yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={page}
        totalPages={totalPages}
        total={filteredMaterials.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {!embedded ? (
        <ListPageHeader
          title="Materials"
          actions={
            canCreate ? (
              <Button type="button" size="sm" onClick={openCreatePage}>
                <Plus className="size-4" aria-hidden />
                Create
              </Button>
            ) : null
          }
        />
      ) : null}

      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}

      <ImageLightboxModal
        isOpen={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        src={previewImage?.src}
        title={previewImage?.title}
        subtitle={previewImage?.subtitle}
      />
    </div>
  );
}
