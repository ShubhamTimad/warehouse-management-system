import { useState } from "react";
import {
  Boxes,
  ClipboardList,
  Layers3,
  MapPin,
  Package,
  Pencil,
  Warehouse,
  ZoomIn,
} from "lucide-react";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import {
  HeroStatCard,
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
} from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  WorkspaceTabs,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatDateTime,
  formatQuantityWithUom,
  formatUomDisplay,
} from "@/pages/workspace/workspace-shared";
import { getRackCodeFromBin } from "@/features/inventory/stock-utils";

const compactCellClass = "py-3";

function formatQty(value) {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function formatLineQuantity(line) {
  return formatQuantityWithUom(line.quantity, line.uom);
}

function formatMasterLabel(line) {
  if (!line.master_number) return "—";
  if (line.master_type === "WAREHOUSE_ORDER")
    return `Order ${line.master_number}`;
  if (line.master_type === "WAREHOUSE_RESERVATION")
    return `Reservation ${line.master_number}`;
  return line.master_number;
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

function MovementHistoryTable({ lines, loading, emptyLabel, variant }) {
  const colSpan = variant === "storage-location" ? 7 : 6;

  return (
    <Table>
      <TableHeader>
        <AdminTableHeaderRow>
          <AdminTableHeadCell>Posted</AdminTableHeadCell>
          <AdminTableHeadCell>Transaction</AdminTableHeadCell>
          {variant === "storage-location" ? (
            <>
              <AdminTableHeadCell>From SL / bin</AdminTableHeadCell>
              <AdminTableHeadCell>To SL / bin</AdminTableHeadCell>
            </>
          ) : variant === "issue" ? (
            <AdminTableHeadCell>From bin</AdminTableHeadCell>
          ) : variant === "return" ? (
            <AdminTableHeadCell>To bin</AdminTableHeadCell>
          ) : (
            <>
              <AdminTableHeadCell>From bin</AdminTableHeadCell>
              <AdminTableHeadCell>To bin</AdminTableHeadCell>
            </>
          )}
          <AdminTableHeadCell>Master</AdminTableHeadCell>
          <AdminTableHeadCell>Batch</AdminTableHeadCell>
          <AdminTableHeadCell className="text-right">
            Quantity
          </AdminTableHeadCell>
        </AdminTableHeaderRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          <AdminTableEmptyRow colSpan={colSpan}>
            Loading movement history…
          </AdminTableEmptyRow>
        ) : lines.length ? (
          lines.map((line) => (
            <AdminTableBodyRow key={line.id} interactive={false}>
              <AdminTableCell
                className={cn(
                  compactCellClass,
                  "text-sm text-black dark:text-white font-medium",
                )}
              >
                {formatDateTime(line.posted_at)}
              </AdminTableCell>
              <AdminTableCell
                className={cn(
                  compactCellClass,
                  "font-mono text-xs font-normal",
                )}
              >
                {line.transaction_no}
              </AdminTableCell>
              {variant === "storage-location" ? (
                <>
                  <AdminTableCell className={compactCellClass}>
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-black dark:text-white">
                        {line.from_storage_location_code ?? "—"}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-black dark:text-white">
                        {line.from_bin_code ?? "—"}
                      </p>
                    </div>
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-black dark:text-white">
                        {line.to_storage_location_code ?? "—"}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-black dark:text-white">
                        {line.to_bin_code ?? "—"}
                      </p>
                    </div>
                  </AdminTableCell>
                </>
              ) : variant === "issue" ? (
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "font-mono text-xs text-black dark:text-white font-medium",
                  )}
                >
                  {line.from_bin_code ?? "—"}
                </AdminTableCell>
              ) : variant === "return" ? (
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "font-mono text-xs text-black dark:text-white font-medium",
                  )}
                >
                  {line.to_bin_code ?? "—"}
                </AdminTableCell>
              ) : (
                <>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "font-mono text-xs text-black dark:text-white font-medium",
                    )}
                  >
                    {line.from_bin_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "font-mono text-xs text-black dark:text-white font-medium",
                    )}
                  >
                    {line.to_bin_code ?? "—"}
                  </AdminTableCell>
                </>
              )}
              <AdminTableCell className={cn(compactCellClass, "text-sm")}>
                {formatMasterLabel(line)}
              </AdminTableCell>
              <AdminTableCell
                className={cn(
                  compactCellClass,
                  "font-mono text-xs text-black dark:text-white font-medium",
                )}
              >
                {line.batch_code ?? "—"}
              </AdminTableCell>
              <AdminTableCell className={cn(compactCellClass, "text-right")}>
                <span className="text-base font-semibold tabular-nums text-foreground">
                  {formatLineQuantity(line)}
                </span>
              </AdminTableCell>
            </AdminTableBodyRow>
          ))
        ) : (
          <AdminTableEmptyRow colSpan={colSpan}>
            {emptyLabel}
          </AdminTableEmptyRow>
        )}
      </TableBody>
    </Table>
  );
}

function GoodsReceiptHistoryTable({ goodsReceipts, loading, emptyLabel }) {
  return (
    <Table>
      <TableHeader>
        <AdminTableHeaderRow>
          <AdminTableHeadCell className="text-[13px]">GR no.</AdminTableHeadCell>
          <AdminTableHeadCell className="text-[13px]">Posting date</AdminTableHeadCell>
          <AdminTableHeadCell className="text-[13px]">Reference</AdminTableHeadCell>
          <AdminTableHeadCell className="text-[13px]">Line</AdminTableHeadCell>
          <AdminTableHeadCell className="text-[13px]">Batch</AdminTableHeadCell>
          <AdminTableHeadCell className="text-[13px] text-right">
            Quantity
          </AdminTableHeadCell>
        </AdminTableHeaderRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          <AdminTableEmptyRow colSpan={6}>
            Loading good receipts…
          </AdminTableEmptyRow>
        ) : goodsReceipts.length ? (
          goodsReceipts.map((line) => (
            <AdminTableBodyRow key={line.id} interactive={false}>
              <AdminTableCell
                className={cn(
                  compactCellClass,
                  "font-mono text-sm font-normal",
                )}
              >
                {line.document_no}
              </AdminTableCell>
              <AdminTableCell
                className={cn(
                  compactCellClass,
                  "text-sm font-normal",
                )}
              >
                {line.posting_date ? formatDate(line.posting_date) : "—"}
              </AdminTableCell>
              <AdminTableCell
                className={cn(
                  compactCellClass,
                  "font-mono text-xs font-normal",
                )}
              >
                {line.external_reference_no ?? "—"}
              </AdminTableCell>
              <AdminTableCell
                className={cn(compactCellClass, "tabular-nums text-sm")}
              >
                {line.line_no}
              </AdminTableCell>
              <AdminTableCell
                className={cn(
                  compactCellClass,
                  "font-mono text-xs font-normal",
                )}
              >
                {line.batch_code ?? "—"}
              </AdminTableCell>
              <AdminTableCell className={cn(compactCellClass, "text-right")}>
                <span className="text-base font-semibold tabular-nums text-foreground">
                  {formatLineQuantity(line)}
                </span>
              </AdminTableCell>
            </AdminTableBodyRow>
          ))
        ) : (
          <AdminTableEmptyRow colSpan={6}>{emptyLabel}</AdminTableEmptyRow>
        )}
      </TableBody>
    </Table>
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
  const warehouseCount = new Set(
    quants.map((quant) => quant.warehouse_code).filter(Boolean),
  ).size;
  const binCount = new Set(
    quants.map((quant) => quant.bin_code).filter(Boolean),
  ).size;
  const goodsReceiptDocumentCount = new Set(
    goodsReceipts.map((line) => line.document_id),
  ).size;
  const uomLabel = formatUomDisplay(material.base_uom);
  const historyLoading = goodsReceiptsLoading || movementHistoryLoading;

  const historyCounts = {
    "goods-receipts": goodsReceipts.length,
    "bin-transfers": movementHistory?.bin_transfers.length ?? 0,
    "storage-location": movementHistory?.storage_location_transfers.length ?? 0,
    "issue-orders": movementHistory?.issue_orders.length ?? 0,
    "issue-reservations": movementHistory?.issue_reservations.length ?? 0,
    "return-orders": movementHistory?.return_orders.length ?? 0,
    "return-reservations": movementHistory?.return_reservations.length ?? 0,
  };

  const defaultTab =
    Object.entries(historyCounts).find(([, count]) => count > 0)?.[0] ??
    "goods-receipts";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit gap-1.5 px-2 text-black hover:text-black dark:text-white font-semibold"
          onClick={onBack}
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </Button>
        {canEdit && onEdit ? (
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5"
            onClick={onEdit}
          >
            <Pencil className="size-4" aria-hidden />
            Edit
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] text-black">
        <HeroStatCard
          theme={{
            tag: "Inventory on hand",
            icon: Package,
            surface:
              "border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-background to-background dark:border-emerald-900/40 dark:from-emerald-950/30",
            iconWrap:
              "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
            accentBar: "from-emerald-500 to-emerald-400",
            pattern:
              "bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.12),transparent_55%)]",
          }}
          label="Total Available Stock"
          value={loading ? "…" : formatQty(totalInventoryQty)}
          hint={
            loading
              ? "Loading stock…"
              : `${uomLabel}${totalInventoryQty > 0 ? ` across ${quants.length} bin position${quants.length === 1 ? "" : "s"}` : ""}`
          }
        />

        <div className="app-panel flex flex-col justify-between overflow-hidden p-5 text-black">
          <div className="flex items-start gap-4">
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
          label="Stock Position"
          value={loading ? "…" : quants.length}
          icon={Layers3}
          accent
        />

        <KpiCard
          label="Good Receipt"
          value={goodsReceiptsLoading ? "…" : goodsReceiptDocumentCount || "—"}
          icon={ClipboardList}
        />

        <KpiCard
          label="Shelf Life / Expiry"
          value={material.shelf_life_days != null ? `${material.shelf_life_days} Days` : "—"}
          icon={Boxes}
        />

        <KpiCard
          label="Reorder Value"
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
            <ProfileRow label="Unit of Measure" value={uomLabel} />
            <ProfileRow
              label="Material Group"
              value={material.material_group ?? "—"}
            />
            <ProfileRow
              label="Expiry / Shelf Life"
              value={material.shelf_life_days != null ? `${material.shelf_life_days} Days` : "—"}
            />
            <ProfileRow
              label="Reorder Value / Point"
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
          description={
            loading
              ? "Loading bin-level stock…"
              : quants.length
                ? `${quants.length} active position${quants.length === 1 ? "" : "s"} in warehouse`
                : "No stock recorded after goods receipt and putaway"
          }
          className="min-h-[16rem]"
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Location</AdminTableHeadCell>
                <AdminTableHeadCell>Bin</AdminTableHeadCell>
                <AdminTableHeadCell>Batch</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">
                  Available qty
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <AdminTableEmptyRow colSpan={4}>
                  Loading stock…
                </AdminTableEmptyRow>
              ) : quants.length ? (
                quants.map((quant) => (
                  <AdminTableBodyRow key={quant.id} interactive={false}>
                    <AdminTableCell className={compactCellClass}>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {quant.warehouse_code ?? "—"}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-black dark:text-white">
                          {[
                            quant.plant_code,
                            quant.storage_location_code,
                            getRackCodeFromBin(quant),
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </p>
                      </div>
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <span className="inline-flex rounded-md bg-primary/10 border border-primary/20 px-2 py-1 font-mono text-xs font-semibold text-primary">
                        {quant.bin_code ?? "—"}
                      </span>
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(
                        compactCellClass,
                        "font-mono text-xs text-black dark:text-white font-medium",
                      )}
                    >
                      {quant.batch_code ?? "—"}
                    </AdminTableCell>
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
                <AdminTableEmptyRow colSpan={4}>
                  No stock in bins yet.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      </div>

      <AdminDataTable
        title="Material Lifecycle"
        description={
          historyLoading
            ? "Loading movement history for this material…"
            : ""
        }
        className="min-h-[18rem]"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <WorkspaceTabs
          defaultValue={defaultTab}
          className="flex min-h-0 flex-1 flex-col"
        >
          <WorkspaceTabsList className="px-4 pt-3">
            <WorkspaceTabsTrigger value="goods-receipts">
              Goods Receipt ({historyCounts["goods-receipts"]})
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="bin-transfers">
              Bin Transfer ({historyCounts["bin-transfers"]})
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="storage-location">
              Storage Location ({historyCounts["storage-location"]})
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="issue-orders">
              Issue Order ({historyCounts["issue-orders"]})
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="issue-reservations">
              Issue Reservation ({historyCounts["issue-reservations"]})
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="return-orders">
              Return Order ({historyCounts["return-orders"]})
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="return-reservations">
              Return Reservation ({historyCounts["return-reservations"]})
            </WorkspaceTabsTrigger>
          </WorkspaceTabsList>

          <TabsContent
            value="goods-receipts"
            className="mt-0 min-h-0 flex-1 overflow-auto px-0 pb-0"
          >
            <GoodsReceiptHistoryTable
              goodsReceipts={goodsReceipts}
              loading={goodsReceiptsLoading}
              emptyLabel="No goods receipt lines for this material."
            />
          </TabsContent>
          <TabsContent
            value="bin-transfers"
            className="mt-0 min-h-0 flex-1 overflow-auto px-0 pb-0"
          >
            <MovementHistoryTable
              lines={movementHistory?.bin_transfers ?? []}
              loading={movementHistoryLoading}
              emptyLabel="No bin-to-bin transfers for this material."
              variant="transfer"
            />
          </TabsContent>
          <TabsContent
            value="storage-location"
            className="mt-0 min-h-0 flex-1 overflow-auto px-0 pb-0"
          >
            <MovementHistoryTable
              lines={movementHistory?.storage_location_transfers ?? []}
              loading={movementHistoryLoading}
              emptyLabel="No storage location transfers for this material."
              variant="storage-location"
            />
          </TabsContent>
          <TabsContent
            value="issue-orders"
            className="mt-0 min-h-0 flex-1 overflow-auto px-0 pb-0"
          >
            <MovementHistoryTable
              lines={movementHistory?.issue_orders ?? []}
              loading={movementHistoryLoading}
              emptyLabel="No issue order picks for this material."
              variant="issue"
            />
          </TabsContent>
          <TabsContent
            value="issue-reservations"
            className="mt-0 min-h-0 flex-1 overflow-auto px-0 pb-0"
          >
            <MovementHistoryTable
              lines={movementHistory?.issue_reservations ?? []}
              loading={movementHistoryLoading}
              emptyLabel="No issue reservation picks for this material."
              variant="issue"
            />
          </TabsContent>
          <TabsContent
            value="return-orders"
            className="mt-0 min-h-0 flex-1 overflow-auto px-0 pb-0"
          >
            <MovementHistoryTable
              lines={movementHistory?.return_orders ?? []}
              loading={movementHistoryLoading}
              emptyLabel="No return order confirmations for this material."
              variant="return"
            />
          </TabsContent>
          <TabsContent
            value="return-reservations"
            className="mt-0 min-h-0 flex-1 overflow-auto px-0 pb-0"
          >
            <MovementHistoryTable
              lines={movementHistory?.return_reservations ?? []}
              loading={movementHistoryLoading}
              emptyLabel="No return reservation confirmations for this material."
              variant="return"
            />
          </TabsContent>
        </WorkspaceTabs>
      </AdminDataTable>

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
