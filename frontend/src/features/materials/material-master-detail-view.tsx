import {
  Boxes,
  ClipboardList,
  Layers3,
  MapPin,
  Package,
  Pencil,
  Warehouse,
} from "lucide-react";
import { HeroStatCard, KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import { AdminPanel, AdminPillBadge, AdminTableCell, AdminTableEmptyRow, AdminTableHeadCell, AdminTableHeaderRow } from "@/components/layout/admin-ui";
import { AdminDataTable, AdminTableBodyRow } from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatQuantityWithUom, formatUomDisplay } from "@/pages/workspace/workspace-shared";
import type { InventoryQuantPublic, MaterialGoodsReceiptHistoryPublic, MaterialPublic } from "../../types/api";

const compactCellClass = "py-3";

function formatQty(value: number): string {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function formatLineQuantity(line: MaterialGoodsReceiptHistoryPublic): string {
  return formatQuantityWithUom(line.quantity, line.uom);
}

function ProfileRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 px-4 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

interface MaterialMasterDetailViewProps {
  material: MaterialPublic;
  quants: InventoryQuantPublic[];
  goodsReceipts: MaterialGoodsReceiptHistoryPublic[];
  loading: boolean;
  goodsReceiptsLoading: boolean;
  canEdit?: boolean;
  onBack: () => void;
  onEdit?: () => void;
}

export function MaterialMasterDetailView({
  material,
  quants,
  goodsReceipts,
  loading,
  goodsReceiptsLoading,
  canEdit = false,
  onBack,
  onEdit,
}: MaterialMasterDetailViewProps) {
  const totalInventoryQty = quants.reduce((sum, quant) => sum + Number(quant.available_qty), 0);
  const warehouseCount = new Set(quants.map((quant) => quant.warehouse_code).filter(Boolean)).size;
  const binCount = new Set(quants.map((quant) => quant.bin_code).filter(Boolean)).size;
  const goodsReceiptDocumentCount = new Set(goodsReceipts.map((line) => line.document_id)).size;
  const uomLabel = formatUomDisplay(material.base_uom);
  const detailLoading = loading || goodsReceiptsLoading;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
          onClick={onBack}
        >
          Back to list
        </Button>
        {canEdit && onEdit ? (
          <Button type="button" size="sm" className="h-8 gap-1.5" onClick={onEdit}>
            <Pencil className="size-4" aria-hidden />
            Edit material
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <HeroStatCard
          theme={{
            tag: "Inventory on hand",
            icon: Package,
            surface: "border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-background to-background dark:border-emerald-900/40 dark:from-emerald-950/30",
            iconWrap: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
            accentBar: "from-emerald-500 to-emerald-400",
            pattern: "bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.12),transparent_55%)]",
          }}
          label="Total available stock"
          value={loading ? "…" : formatQty(totalInventoryQty)}
          hint={loading ? "Loading stock…" : `${uomLabel}${totalInventoryQty > 0 ? ` across ${quants.length} bin position${quants.length === 1 ? "" : "s"}` : ""}`}
        />

        <div className="app-panel flex flex-col justify-between overflow-hidden p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Package className="size-6" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                  {material.material_code}
                </span>
                {material.material_group ? (
                  <AdminPillBadge tone="info">{material.material_group}</AdminPillBadge>
                ) : null}
              </div>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">{material.material_name}</h2>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {totalInventoryQty > 0 ? (
              <AdminPillBadge tone="success">{formatQty(totalInventoryQty)} {uomLabel} in stock</AdminPillBadge>
            ) : (
              <AdminPillBadge tone="neutral">No stock in bins</AdminPillBadge>
            )}
            <AdminPillBadge tone="neutral">{uomLabel}</AdminPillBadge>
            {goodsReceiptDocumentCount > 0 ? (
              <AdminPillBadge tone="info">
                {goodsReceiptDocumentCount} goods receipt{goodsReceiptDocumentCount === 1 ? "" : "s"}
              </AdminPillBadge>
            ) : null}
          </div>
        </div>
      </div>

      <KpiGrid>
        <KpiCard
          label="Stock positions"
          value={loading ? "…" : quants.length}
          hint="Active bin records"
          icon={Layers3}
          accent
        />
        <KpiCard
          label="Goods receipts"
          value={goodsReceiptsLoading ? "…" : goodsReceiptDocumentCount || "—"}
          hint={
            goodsReceiptsLoading
              ? "Loading receipt history…"
              : "Posted receipts for this material"
          }
          icon={ClipboardList}
        />
        <KpiCard
          label="Warehouses"
          value={loading ? "…" : warehouseCount || "—"}
          hint="Locations holding stock"
          icon={Warehouse}
        />
        <KpiCard
          label="Bins"
          value={loading ? "…" : binCount || "—"}
          hint="Storage bins in use"
          icon={Boxes}
        />
        <KpiCard
          label="Material group"
          value={material.material_group ?? "—"}
          hint="Classification"
          icon={MapPin}
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <AdminPanel title="Material profile" contentClassName="p-0">
          <dl>
            <ProfileRow label="Material number" value={material.material_code} />
            <ProfileRow label="Description" value={material.material_name} />
            <ProfileRow label="Unit of measure" value={uomLabel} />
            <ProfileRow label="Material group" value={material.material_group ?? "—"} />
            <ProfileRow
              label="Extended description"
              value={
                <span className="block max-w-[14rem] text-right text-sm leading-relaxed font-normal text-muted-foreground">
                  {material.material_description?.trim() || "—"}
                </span>
              }
            />
          </dl>
        </AdminPanel>

        <AdminDataTable
          title="Stock by location"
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
                <AdminTableHeadCell className="text-right">Available qty</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <AdminTableEmptyRow colSpan={4}>Loading stock…</AdminTableEmptyRow>
              ) : quants.length ? (
                quants.map((quant) => (
                  <AdminTableBodyRow key={quant.id} interactive={false}>
                    <AdminTableCell className={compactCellClass}>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{quant.warehouse_code ?? "—"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {[quant.plant_code, quant.storage_location_code].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <span className="inline-flex rounded-md bg-primary/10 px-2 py-1 font-mono text-xs font-semibold text-primary">
                        {quant.bin_code ?? "—"}
                      </span>
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "font-mono text-xs text-muted-foreground")}>
                      {quant.batch_code ?? "—"}
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "text-right")}>
                      <span className="text-base font-semibold tabular-nums text-foreground">
                        {formatQty(Number(quant.available_qty))}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{formatUomDisplay(quant.uom)}</span>
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={4}>No stock in bins yet.</AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      </div>

      <AdminDataTable
        title="Goods receipt history"
        description={
          goodsReceiptsLoading
            ? "Loading goods receipts for this material…"
            : goodsReceipts.length
              ? `${goodsReceipts.length} line${goodsReceipts.length === 1 ? "" : "s"} across ${goodsReceiptDocumentCount} document${goodsReceiptDocumentCount === 1 ? "" : "s"}`
              : "No goods receipts posted for this material yet"
        }
        className="min-h-[14rem]"
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>GR no.</AdminTableHeadCell>
              <AdminTableHeadCell>Posting date</AdminTableHeadCell>
              <AdminTableHeadCell>PO reference</AdminTableHeadCell>
              <AdminTableHeadCell>Line</AdminTableHeadCell>
              <AdminTableHeadCell>Batch</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">Quantity</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {goodsReceiptsLoading ? (
              <AdminTableEmptyRow colSpan={6}>Loading goods receipts…</AdminTableEmptyRow>
            ) : goodsReceipts.length ? (
              goodsReceipts.map((line) => (
                <AdminTableBodyRow key={line.id} interactive={false}>
                  <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>
                    {line.document_no}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm text-muted-foreground")}>
                    {line.posting_date ? formatDate(line.posting_date) : "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "font-mono text-xs text-muted-foreground")}>
                    {line.external_reference_no ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "tabular-nums text-sm")}>
                    {line.line_no}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "font-mono text-xs text-muted-foreground")}>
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
              <AdminTableEmptyRow colSpan={6}>
                {detailLoading ? "Loading…" : "No goods receipt lines for this material."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
