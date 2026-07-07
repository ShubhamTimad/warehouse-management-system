import { ClipboardList, Layers3, Package, Pencil, Truck, Warehouse } from "lucide-react";
import { HeroStatCard, KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { AdminDataTable, AdminTableBodyRow } from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, parseQuantityValue, StatusBadge } from "@/pages/workspace/workspace-shared";
import type { WarehouseDocumentItemPublic, WarehouseDocumentPublic } from "../../types/api";

const compactCellClass = "py-3";

function formatQuantityDisplay(quantity: string, uom: string | null): string {
  const parsed = parseQuantityValue(quantity);
  const formatted = Number.isInteger(parsed)
    ? parsed.toLocaleString()
    : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });
  if (!uom) return formatted;
  return `${formatted} ${uom}`;
}

function formatItemQuantity(item: WarehouseDocumentItemPublic): string {
  return formatQuantityDisplay(item.open_quantity ?? item.quantity, item.uom);
}

function summarizeMovementCodes(document: WarehouseDocumentPublic): string {
  const codes = document.movement_codes.length > 0 ? document.movement_codes : ["WMSD-101"];
  if (codes.length === 1) return codes[0];
  return `${codes[0]} +${codes.length - 1}`;
}

function ProfileRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 px-4 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

interface GoodsReceiptDetailViewProps {
  document: WarehouseDocumentPublic;
  items: WarehouseDocumentItemPublic[];
  loading: boolean;
  canEdit?: boolean;
  onBack: () => void;
  onEdit?: () => void;
}

export function GoodsReceiptDetailView({
  document,
  items,
  loading,
  canEdit = false,
  onBack,
  onEdit,
}: GoodsReceiptDetailViewProps) {
  const materialCount = new Set(items.map((item) => item.material_code)).size;
  const openLineCount = items.filter((item) => item.status.toUpperCase() !== "COMPLETED").length;
  const totalQtyLabel = formatQuantityDisplay(document.total_quantity, document.quantity_uom);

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
            Edit GR
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <HeroStatCard
          theme={{
            tag: "Received quantity",
            icon: ClipboardList,
            surface:
              "border-blue-200/70 bg-gradient-to-br from-blue-50/90 via-background to-background dark:border-blue-900/40 dark:from-blue-950/30",
            iconWrap: "bg-blue-500/10 text-blue-700 ring-blue-500/20 dark:text-blue-300",
            accentBar: "from-blue-500 to-blue-400",
            pattern: "bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.12),transparent_55%)]",
          }}
          label="Total received"
          value={loading ? "…" : totalQtyLabel}
          hint={
            loading
              ? "Loading line items…"
              : `${document.item_count} line${document.item_count === 1 ? "" : "s"} · ${document.open_item_count} open`
          }
        />

        <div className="app-panel flex flex-col justify-between overflow-hidden p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <ClipboardList className="size-6" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                  {document.document_no}
                </span>
                <StatusBadge status={document.status} />
              </div>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
                {document.supplier_name || document.supplier_code || "Goods receipt"}
              </h2>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {document.external_reference_no ? (
              <AdminPillBadge tone="info">PO {document.external_reference_no}</AdminPillBadge>
            ) : null}
            <AdminPillBadge tone="neutral">
              {[document.plant_code, document.warehouse_code].filter(Boolean).join(" · ") || "No plant mapped"}
            </AdminPillBadge>
          </div>
        </div>
      </div>

      <KpiGrid>
        <KpiCard
          label="Line items"
          value={loading ? "…" : document.item_count}
          hint="Total GR lines"
          icon={Layers3}
          accent
        />
        <KpiCard
          label="Open lines"
          value={loading ? "…" : openLineCount || document.open_item_count}
          hint="Pending processing"
          icon={Package}
        />
        <KpiCard
          label="Materials"
          value={loading ? "…" : materialCount || document.material_codes.length || "—"}
          hint="Distinct materials"
          icon={Truck}
        />
        <KpiCard
          label="Movement"
          value={summarizeMovementCodes(document)}
          hint="GR movement type"
          icon={Warehouse}
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <AdminPanel title="GR profile" contentClassName="p-0">
          <dl>
            <ProfileRow label="GR number" value={document.document_no} />
            <ProfileRow label="Posting date" value={formatDate(document.posting_date)} />
            <ProfileRow label="Document date" value={formatDate(document.document_date)} />
            <ProfileRow label="Plant" value={document.plant_code ?? "—"} />
            <ProfileRow label="Warehouse" value={document.warehouse_code ?? "—"} />
            <ProfileRow
              label="Supplier"
              value={document.supplier_name || document.supplier_code || "—"}
            />
            <ProfileRow label="PO reference" value={document.external_reference_no ?? "—"} />
            <ProfileRow
              label="Remarks"
              value={
                <span className="block max-w-[14rem] text-right text-sm leading-relaxed font-normal text-muted-foreground">
                  {document.remarks?.trim() || "—"}
                </span>
              }
            />
          </dl>
        </AdminPanel>

        <AdminDataTable
          title="GR line items"
          description={
            loading
              ? "Loading line items…"
              : items.length
                ? `${items.length} line${items.length === 1 ? "" : "s"} on this document`
                : "No lines recorded on this goods receipt"
          }
          className="min-h-[16rem]"
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Line</AdminTableHeadCell>
                <AdminTableHeadCell>Material</AdminTableHeadCell>
                <AdminTableHeadCell>Receiving bin</AdminTableHeadCell>
                <AdminTableHeadCell>Batch / SU</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">Quantity</AdminTableHeadCell>
                <AdminTableHeadCell>Status</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <AdminTableEmptyRow colSpan={6}>Loading line items…</AdminTableEmptyRow>
              ) : items.length ? (
                items.map((item) => (
                  <AdminTableBodyRow key={item.id} interactive={false}>
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums text-muted-foreground")}>
                      {item.line_no}
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-foreground">{item.material_code}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.material_name}</p>
                      </div>
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <span className="inline-flex rounded-md bg-primary/10 px-2 py-1 font-mono text-xs font-semibold text-primary">
                        {item.from_bin_code ?? "—"}
                      </span>
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "font-mono text-xs text-muted-foreground")}>
                      {item.batch_code ?? item.su_no ?? "—"}
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "text-right")}>
                      <span className="text-base font-semibold tabular-nums text-foreground">
                        {formatItemQuantity(item)}
                      </span>
                      {item.movement_code ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground">{item.movement_code}</span>
                      ) : null}
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <StatusBadge status={item.status} />
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={6}>No line items on this goods receipt.</AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      </div>
    </div>
  );
}
