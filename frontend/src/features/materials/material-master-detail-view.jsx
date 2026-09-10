import { useState } from "react";
import {
  ClipboardList,
  MapPin,
  Package,
  Pencil,
  Warehouse,
  ZoomIn,
} from "lucide-react";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import { PageLoader } from "@/components/ui/page-loader";
import {
  KpiCard,
  KpiGrid,
} from "@/components/dashboard/dashboard-kpi";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailBackButton,
} from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatUomDisplay,
} from "@/pages/workspace/workspace-shared";
import { getRackCodeFromBin } from "@/features/inventory/stock-utils";

const compactCellClass = "py-3";

function formatQty(value) {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function formatListDate(value) {
  if (!value) return "—";
  return formatDate(value) || "—";
}

function ProfileRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 px-4 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-bold text-black dark:text-white">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-sm font-normal text-black dark:text-white">
        {value}
      </dd>
    </div>
  );
}



export function MaterialMasterDetailView({
  material,
  quants,
  goodsReceipts,
  movementHistory,
  loading,
  goodsReceiptsLoading,
  movementHistoryLoading,
  canEdit = false,
  onBack,
  onEdit,
}) {
  const [isImageOpen, setIsImageOpen] = useState(false);
  const totalInventoryQty = quants.reduce(
    (sum, quant) => sum + Number(quant.available_qty),
    0,
  );
  const goodsReceiptDocumentCount = new Set(
    goodsReceipts.map((line) => line.document_id),
  ).size;
  const uomLabel = formatUomDisplay(material.base_uom);
  const isBatchManaged = Boolean(material.is_batch_managed);
  const isSerialManaged = Boolean(material.is_serial_managed);
  // Neither batch nor serial → stock is BIN + Material only (no batch / mfg / expiry columns).
  const isPlainStock = !isBatchManaged && !isSerialManaged;

  // One row per inventory quant (BIN + Material [+ Batch]). Same bin can repeat for different batches.
  const stockRows = [...quants].sort((a, b) => {
    const binCmp = String(a.bin_code ?? "").localeCompare(String(b.bin_code ?? ""));
    if (binCmp !== 0) return binCmp;
    return String(a.batch_code ?? "").localeCompare(String(b.batch_code ?? ""));
  });
  const hasMfgData = stockRows.some((quant) => Boolean(quant.manufacturing_date));
  const hasExpiryData =
    material.shelf_life_days != null ||
    stockRows.some((quant) => Boolean(quant.expiry_date));

  // Plain material: WH, SL, RACK, BIN, AVAILABLE QTY
  // Batch managed: WH, SL, RACK, BIN, BATCH, [MFG], [EXPIRY], AVAILABLE QTY
  // Serial only (no batch): WH, SL, RACK, BIN, AVAILABLE QTY (serials tracked separately)
  const showBatchColumn = isBatchManaged;
  const showExpiryColumn = isBatchManaged && hasExpiryData;
  const showMfgColumn = isBatchManaged && (hasExpiryData || hasMfgData);
  const stockColSpan =
    5 + (showBatchColumn ? 1 : 0) + (showMfgColumn ? 1 : 0) + (showExpiryColumn ? 1 : 0);
  const headClass =
    "text-black font-bold uppercase tracking-wider text-[11px]";
  const textCellClass = cn(
    compactCellClass,
    "text-xs font-medium text-black dark:text-white",
  );
  const stockDescription = loading
    ? "Loading...."
    : stockRows.length
      ? isPlainStock
        ? `${stockRows.length} stock line${stockRows.length === 1 ? "" : "s"} by bin`
        : `${stockRows.length} stock line${stockRows.length === 1 ? "" : "s"} (bin + batch)`
      : "No stock recorded after goods receipt and putaway";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="text-black">
        <div className="app-panel flex flex-col justify-between overflow-hidden p-5 text-black">
          <div className="flex items-start gap-3">
            <DetailBackButton
              onClick={onBack}
              className="-ml-2 mt-1.5 text-black hover:text-black dark:text-white"
            />
            {material.image_url ? (
              <button
                type="button"
                onClick={() => setIsImageOpen(true)}
                title="Click to enlarge image"
                className="group relative size-16 shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-muted/20 shadow-xs transition-all hover:ring-2 hover:ring-primary/50 cursor-pointer text-left"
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
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <Package className="size-6" aria-hidden />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-black">
                  {material.material_code}
                </span>

                {material.material_group ? (
                  <AdminPillBadge tone="info">
                    {material.material_group}
                  </AdminPillBadge>
                ) : null}
              </div>

              <h2 className="mt-2 text-xl font-semibold tracking-tight text-black">
                {material.material_name}
              </h2>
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

          <div className="mt-4 flex flex-wrap gap-2">
            {totalInventoryQty > 0 ? (
              <AdminPillBadge tone="success">
                {formatQty(totalInventoryQty)} {uomLabel} in stock
              </AdminPillBadge>
            ) : (
              <AdminPillBadge tone="neutral">No stock in bins</AdminPillBadge>
            )}

            <AdminPillBadge tone="neutral">{uomLabel}</AdminPillBadge>

            {goodsReceiptDocumentCount > 0 ? (
              <AdminPillBadge tone="info">
                {goodsReceiptDocumentCount} goods receipt
                {goodsReceiptDocumentCount === 1 ? "" : "s"}
              </AdminPillBadge>
            ) : null}
          </div>
        </div>
      </div>

      <KpiGrid>
        <KpiCard
          label="Good Receipt"
          value={goodsReceiptsLoading ? "…" : goodsReceiptDocumentCount || "—"}
          icon={ClipboardList}
        />

        <KpiCard
          label="Min. Stock Level"
          value={material.reorder_level != null ? `${material.reorder_level} ${uomLabel}` : "—"}
          icon={Warehouse}
        />

        <KpiCard
          label="Material Group"
          value={material.material_group ?? "—"}
          icon={MapPin}
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <AdminPanel title="Material profile" contentClassName="p-0">
          <dl>
            <ProfileRow
              label="Material Number"
              value={material.material_code}
            />
            <ProfileRow label="Description" value={material.material_name} />
            <ProfileRow
              label="Shelf Life"
              value={material.shelf_life_days != null ? `${material.shelf_life_days} Days` : "—"}
            />
            <ProfileRow
              label="Min. Stock Level"
              value={material.reorder_level != null ? `${material.reorder_level} ${uomLabel}` : "—"}
            />
            <ProfileRow
              label="Extended Description"
              value={
                <span className="block max-w-[14rem] text-right text-sm leading-relaxed font-normal text-black dark:text-white">
                  {material.material_description?.trim() || "—"}
                </span>
              }
            />
          </dl>
        </AdminPanel>

        <AdminDataTable
          title="Stock by Location"
          description={stockDescription}
          className="min-h-[16rem]"
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell className={headClass}>WH</AdminTableHeadCell>
                <AdminTableHeadCell className={headClass}>SL</AdminTableHeadCell>
                <AdminTableHeadCell className={headClass}>RACK</AdminTableHeadCell>
                <AdminTableHeadCell className={headClass}>BIN</AdminTableHeadCell>
                {showBatchColumn ? (
                  <AdminTableHeadCell className={headClass}>BATCH</AdminTableHeadCell>
                ) : null}
                {showMfgColumn ? (
                  <AdminTableHeadCell className={headClass}>MFG</AdminTableHeadCell>
                ) : null}
                {showExpiryColumn ? (
                  <AdminTableHeadCell className={headClass}>EXPIRY</AdminTableHeadCell>
                ) : null}
                <AdminTableHeadCell className={cn(headClass, "text-right")}>
                  AVAILABLE QTY
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <AdminTableEmptyRow colSpan={stockColSpan}>
                  <PageLoader className="min-h-32" />
                </AdminTableEmptyRow>
              ) : stockRows.length ? (
                stockRows.map((quant) => (
                  <AdminTableBodyRow key={quant.id} interactive={false}>
                    <AdminTableCell className={textCellClass}>
                      {quant.warehouse_code ?? "—"}
                    </AdminTableCell>
                    <AdminTableCell className={textCellClass}>
                      {quant.storage_location_code ?? "—"}
                    </AdminTableCell>
                    <AdminTableCell className={textCellClass}>
                      {getRackCodeFromBin(quant) || "—"}
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <span className="inline-flex rounded-md bg-primary/10 border border-primary/20 px-2 py-1 font-mono text-xs font-semibold text-primary">
                        {quant.bin_code ?? "—"}
                      </span>
                    </AdminTableCell>
                    {showBatchColumn ? (
                      <AdminTableCell
                        className={cn(
                          compactCellClass,
                          "font-mono text-xs text-black dark:text-white font-medium",
                        )}
                      >
                        {quant.batch_code ?? "—"}
                      </AdminTableCell>
                    ) : null}
                    {showMfgColumn ? (
                      <AdminTableCell className={textCellClass}>
                        {formatListDate(quant.manufacturing_date)}
                      </AdminTableCell>
                    ) : null}
                    {showExpiryColumn ? (
                      <AdminTableCell className={textCellClass}>
                        {formatListDate(quant.expiry_date)}
                      </AdminTableCell>
                    ) : null}
                    <AdminTableCell
                      className={cn(compactCellClass, "text-right")}
                    >
                      <span className="text-base font-semibold tabular-nums text-foreground">
                        {formatQty(Number(quant.available_qty))}
                      </span>
                      <span className="mt-0.5 block text-xs font-medium text-black dark:text-white">
                        {formatUomDisplay(quant.uom)}
                      </span>
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={stockColSpan}>
                  No stock in bins yet.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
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
