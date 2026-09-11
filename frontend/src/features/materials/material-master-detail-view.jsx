import { useState } from "react";
import {
  FileText,
  MapPin,
  Package,
  Pencil,
  ZoomIn,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import { PageLoader } from "@/components/ui/page-loader";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailBackButton,
} from "@/components/layout/admin-ui";
import {
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import {
  formatDate,
  formatUomDisplay,
} from "@/pages/workspace/workspace-shared";
import { getRackCodeFromBin } from "@/features/inventory/stock-utils";

function formatQty(value) {
  if (value == null || value === "") return "—";
  const num = Number(value);
  if (isNaN(num)) return String(value);
  if (Number.isInteger(num)) return num.toLocaleString();
  return num.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function formatListDate(value) {
  if (!value) return "—";
  return formatDate(value) || "—";
}

export function MaterialMasterDetailView({
  material,
  quants,
  goodsReceipts: _goodsReceipts,
  movementHistory: _movementHistory,
  loading,
  goodsReceiptsLoading: _goodsReceiptsLoading,
  movementHistoryLoading: _movementHistoryLoading,
  canEdit = false,
  onBack,
  onEdit,
}) {
  const auth = useAuth();
  const [isImageOpen, setIsImageOpen] = useState(false);

  const activeWarehouseCode =
    (typeof window !== "undefined" ? localStorage.getItem("wms_active_warehouse") : "") ||
    auth?.user?.warehouse_code ||
    "";

  const userWhQuants = activeWarehouseCode
    ? (quants || []).filter(
        (q) =>
          String(q.warehouse_code || "")
            .trim()
            .toUpperCase() === activeWarehouseCode.trim().toUpperCase(),
      )
    : (quants || []);

  const userWhAvailableQty = userWhQuants.reduce(
    (sum, quant) => sum + Number(quant.available_qty || 0),
    0,
  );
  const totalInventoryQty = (quants || []).reduce(
    (sum, quant) => sum + Number(quant.available_qty || 0),
    0,
  );
  const uomLabel = formatUomDisplay(material.base_uom);

  // One row per inventory quant (BIN + Material [+ Batch]).
  const stockRows = [...(quants || [])].sort((a, b) => {
    const binCmp = String(a.bin_code ?? "").localeCompare(String(b.bin_code ?? ""));
    if (binCmp !== 0) return binCmp;
    return String(a.batch_code ?? "").localeCompare(String(b.batch_code ?? ""));
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* 1. HERO HEADER CARD */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-5 shadow-2xs">
        <div className="flex items-start gap-4">
          <DetailBackButton
            onClick={onBack}
            className="-ml-2 mt-1 shrink-0 text-foreground hover:text-foreground"
          />

          {/* Material Image */}
          {material.image_url ? (
            <button
              type="button"
              onClick={() => setIsImageOpen(true)}
              title="Click to enlarge image"
              className="group relative size-20 shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-muted/20 shadow-xs transition-all hover:ring-2 hover:ring-primary/50 cursor-pointer text-left"
            >
              <img
                src={material.image_url}
                alt={material.material_name}
                className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                <ZoomIn className="size-5 text-white drop-shadow-md" />
              </div>
            </button>
          ) : (
            <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
              <Package className="size-8" aria-hidden />
            </div>
          )}

          {/* Info */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-muted px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground border border-border/60">
                {material.material_code}
              </span>

              {material.material_group ? (
                <span className="rounded-md bg-blue-500/10 px-2.5 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {material.material_group}
                </span>
              ) : null}
            </div>

            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {material.material_name}
            </h1>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {material.material_description?.trim() || "Batch-managed bulk industrial polymer resin concentrate."}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Package className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                {formatQty(totalInventoryQty)} {uomLabel} in stock
              </span>

              <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-semibold text-foreground border border-border/60">
                {uomLabel}
              </span>
            </div>
          </div>

          {canEdit && onEdit ? (
            <Button
              type="button"
              size="sm"
              className="h-8 shrink-0 gap-1.5"
              onClick={onEdit}
            >
              <Pencil className="size-4" aria-hidden />
              Edit
            </Button>
          ) : null}
        </div>
      </div>

      {/* 2. MATERIAL PROFILE CARD */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border/60 pb-3">
          <FileText className="size-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-foreground">Material Profile</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 md:gap-x-0 gap-y-4 text-sm pt-1">
          {/* Left Column */}
          <div className="space-y-4 md:pr-8">
            <div className="grid grid-cols-[150px_20px_1fr] items-start">
              <span className="font-bold text-foreground">Material Number</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{material.material_code}</span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-start">
              <span className="font-bold text-foreground">Description</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{material.material_name}</span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-start">
              <span className="font-bold text-foreground">Extended Description</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground leading-relaxed">
                {material.material_description?.trim() || "Batch-managed bulk industrial polymer resin concentrate."}
              </span>
            </div>
          </div>

          {/* Right Column with vertical separator */}
          <div className="space-y-4 md:border-l md:border-border/60 md:pl-8">
            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Material Group</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {material.material_group || "—"}
              </span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Base Unit of Measure</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{uomLabel}</span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Total Qty Available</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {formatQty(userWhAvailableQty)} {uomLabel}
                {activeWarehouseCode ? (
                  <span className="text-xs text-muted-foreground ml-1.5 font-normal">
                    ({activeWarehouseCode})
                  </span>
                ) : null}
              </span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Min. Stock Level</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {material.reorder_level != null ? `${formatQty(material.reorder_level)} ${uomLabel}` : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. STOCK BY LOCATION CARD */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card overflow-hidden shadow-2xs">
        <div className="flex items-center gap-2 p-4 border-b border-border/60">
          <MapPin className="size-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-foreground">Stock by Location</h2>
        </div>

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80">WH</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80">SL</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80">RACK</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80">BIN</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80">BATCH</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80">MFG</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80">EXPIRY</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[12px] font-bold uppercase tracking-wider text-foreground/80 !text-left">AVAILABLE QTY</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={8}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : stockRows.length ? (
              stockRows.map((quant) => (
                <AdminTableBodyRow key={quant.id} interactive={false}>
                  <AdminTableCell className="py-3 text-xs font-bold text-foreground">
                    {quant.warehouse_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-3 text-xs font-medium text-foreground">
                    {quant.storage_location_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-3 text-xs font-medium text-foreground">
                    {getRackCodeFromBin(quant) || "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-3 text-xs font-medium text-foreground">
                    {quant.bin_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-3 font-mono text-xs font-medium text-foreground">
                    {quant.batch_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-3 text-xs font-medium text-foreground">
                    {formatListDate(quant.manufacturing_date)}
                  </AdminTableCell>
                  <AdminTableCell className="py-3 text-xs font-medium text-foreground">
                    {formatListDate(quant.expiry_date)}
                  </AdminTableCell>
                  <AdminTableCell className="py-3 !text-left">
                    <span className="text-sm font-bold tabular-nums text-foreground block">
                      {formatQty(Number(quant.available_qty))}
                    </span>
                    <span className="text-2xs font-medium text-muted-foreground block">
                      {formatUomDisplay(quant.uom)}
                    </span>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={8}>
                No stock in bins yet.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ImageLightboxModal
        isOpen={isImageOpen}
        onClose={() => setIsImageOpen(false)}
        src={material.image_url}
        title={material.material_code}
        subtitle={material.material_name}
      />
    </div>
  );
}
