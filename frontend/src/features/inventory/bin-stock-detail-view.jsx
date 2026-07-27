import { Boxes, ClipboardList, MapPin, Package, Warehouse } from "lucide-react";
import {
  HeroStatCard,
  KpiCard,
  KpiGrid,
} from "@/components/dashboard/dashboard-kpi";
import { AdminPanel, AdminPillBadge } from "@/components/layout/admin-ui";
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
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";

const compactCellClass = "py-3";

function formatQty(value) {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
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

export function BinStockDetailView({ summary, lines, onBack }) {
  const goodsReceiptCount = new Set(
    lines.map((line) => line.goodsReceiptNo).filter(Boolean),
  ).size;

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
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <HeroStatCard
          theme={{
            tag: "Stock in bin",
            icon: Boxes,
            surface:
              "border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-background to-background dark:border-emerald-900/40 dark:from-emerald-950/30",
            iconWrap:
              "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
            accentBar: "from-emerald-500 to-emerald-400",
            pattern:
              "bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.12),transparent_55%)]",
          }}
          label="Total available quantity"
          value={formatQty(summary.totalAvailableQty)}
          hint={`${summary.positionCount} stock position${summary.positionCount === 1 ? "" : "s"} in this bin`}
        />

        <div className="app-panel flex flex-col justify-between overflow-hidden p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <MapPin className="size-6" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                  {summary.binCode}
                </span>
                {summary.storageTypeCode ? (
                  <AdminPillBadge tone="info">
                    {summary.storageTypeCode}
                  </AdminPillBadge>
                ) : null}
              </div>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
                {summary.warehouseCode}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {summary.plantCode}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <AdminPillBadge tone="neutral">
              {summary.materialCount} materials
            </AdminPillBadge>
            {goodsReceiptCount > 0 ? (
              <AdminPillBadge tone="primary">
                {goodsReceiptCount} goods receipts
              </AdminPillBadge>
            ) : null}
          </div>
        </div>
      </div>

      <KpiGrid>
        <KpiCard
          icon={Package}
          label="Materials"
          value={String(summary.materialCount)}
          hint="Unique materials stored in this bin"
        />

        <KpiCard
          icon={Boxes}
          label="Stock positions"
          value={String(summary.positionCount)}
          hint="Active inventory records"
        />

        <KpiCard
          icon={Warehouse}
          label="Warehouse"
          value={summary.warehouseCode}
          hint={summary.plantCode}
        />

        <KpiCard
          icon={ClipboardList}
          label="Goods receipts"
          value={goodsReceiptCount > 0 ? String(goodsReceiptCount) : "—"}
          hint="Linked GR documents"
        />

        <KpiCard
          icon={MapPin}
          label="Storage location"
          value={summary.storageLocationCode ?? "—"}
          hint="Bin location in warehouse"
        />
      </KpiGrid>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <AdminPanel title="Bin profile" contentClassName="p-0">
          <dl>
            <ProfileRow label="Bin code" value={summary.binCode} />
            <ProfileRow label="Warehouse" value={summary.warehouseCode} />
            <ProfileRow label="Plant" value={summary.plantCode} />
            <ProfileRow
              label="Storage type"
              value={summary.storageTypeCode ?? "—"}
            />
            <ProfileRow
              label="Storage location"
              value={summary.storageLocationCode ?? "—"}
            />
          </dl>
        </AdminPanel>

        <AdminDataTable
          title="Stock positions"
          description="Material, goods receipt, and putaway details for this bin."
          className="min-h-[18rem]"
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Material</AdminTableHeadCell>
                <AdminTableHeadCell>GR no.</AdminTableHeadCell>
                <AdminTableHeadCell>Putaway date</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">
                  Available qty
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {lines.length ? (
                lines.map((line) => (
                  <AdminTableBodyRow key={line.id} interactive={false}>
                    <AdminTableCell
                      className={cn(compactCellClass, "max-w-[12rem]")}
                    >
                      <div className="font-mono text-sm font-semibold">
                        {line.material_code}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {line.material_name}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(compactCellClass, "font-mono text-sm")}
                    >
                      {line.goodsReceiptNo ?? "—"}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(
                        compactCellClass,
                        "text-sm text-muted-foreground",
                      )}
                    >
                      {line.putawayDate ? formatDate(line.putawayDate) : "—"}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(
                        compactCellClass,
                        "text-right tabular-nums",
                      )}
                    >
                      {formatQuantityWithUom(line.available_qty, line.uom)}
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={4}>
                  No stock positions in this bin.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      </div>
    </div>
  );
}
