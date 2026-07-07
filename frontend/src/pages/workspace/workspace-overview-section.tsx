import { Fragment } from "react";
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  Package,
  Printer,
  Truck,
  Warehouse,
} from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import type {
  EmptyBinPublic,
  WarehouseDocumentPublic,
  WorkspaceDashboardSummary,
} from "../../types/api";
import { formatDate, StatusBadge } from "./workspace-shared";
import type { OccupiedBinSummary } from "./workspace-types";

interface WorkspaceOverviewSectionProps {
  canViewInventory: boolean;
  dashboardSummary: WorkspaceDashboardSummary | null;
  emptyBins: EmptyBinPublic[];
  goodsReceipts: WarehouseDocumentPublic[];
  occupiedBinCount: number;
  occupiedBinSummaries: OccupiedBinSummary[];
  pendingPrintItemsCount: number;
  putawayTasksCount: number;
}

const FLOW_STEPS = [
  { step: "1", label: "Goods Receipt", detail: "Receive items", icon: Package },
  { step: "2", label: "Label Print", detail: "Print labels", icon: Printer },
  { step: "3", label: "Putaway", detail: "Put items in bin", icon: Warehouse },
  { step: "4", label: "Stock Available", detail: "Available in bin", icon: Boxes },
  { step: "5", label: "Transfer / Issue / Return", detail: "Move or issue stock", icon: Truck },
] as const;

function formatMetricValue(value: number | string): string {
  if (typeof value === "number") {
    return value.toLocaleString();
  }

  const parsed = Number.parseFloat(value);
  if (Number.isFinite(parsed)) {
    return Number.isInteger(parsed)
      ? parsed.toLocaleString()
      : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }

  return value;
}

function sortRecentGoodsReceipts(rows: WarehouseDocumentPublic[]): WarehouseDocumentPublic[] {
  return [...rows]
    .sort((left, right) => {
      const leftDate = Date.parse(left.posting_date ?? left.created_at);
      const rightDate = Date.parse(right.posting_date ?? right.created_at);
      return rightDate - leftDate;
    })
    .slice(0, 4);
}

export function WorkspaceOverviewSection({
  canViewInventory,
  dashboardSummary,
  emptyBins,
  goodsReceipts,
  occupiedBinCount,
  occupiedBinSummaries,
  pendingPrintItemsCount,
  putawayTasksCount,
}: WorkspaceOverviewSectionProps) {
  const emptyBinTotal = dashboardSummary?.hierarchy.empty_bins_total ?? emptyBins.length;
  const occupiedBinTotal = dashboardSummary?.hierarchy.occupied_bins_total ?? occupiedBinCount;
  const storageUnitStockTotal = canViewInventory
    ? dashboardSummary?.stock.storage_units_in_stock_total ?? "-"
    : dashboardSummary?.master_data.storage_units_total ?? "-";
  const pendingPutawayTotal = dashboardSummary?.operations.putaway_tasks_open ?? putawayTasksCount;
  const recentGoodsReceiptRows = sortRecentGoodsReceipts(goodsReceipts);

  return (
    <div className="flex flex-col gap-[var(--app-section-gap)]">
      {!dashboardSummary ? (
        <p className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">
          Live dashboard summary is still loading. Showing the workspace counters already available in this session.
        </p>
      ) : null}

      {!canViewInventory ? (
        <p className="rounded-lg border border-border/70 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
          Inventory visibility is hidden for this role. Stock and bin cards show only the values allowed by current
          permissions.
        </p>
      ) : null}

      <AdminPanel
        title="Warehouse process flow"
        description="Standard receiving path from goods receipt through stock availability."
        contentClassName="p-4"
      >
        <div className="flex flex-wrap items-stretch gap-3">
          {FLOW_STEPS.map((step, index) => (
            <Fragment key={step.step}>
              <article className="flex min-w-[9.5rem] flex-1 items-start gap-3 rounded-lg border border-border/70 bg-muted/15 p-3">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {step.step}
                </span>
                <div className="min-w-0">
                  <div className="mb-1.5 flex items-center gap-2">
                    <step.icon className="size-4 text-primary" aria-hidden />
                    <strong className="text-sm font-semibold text-foreground">{step.label}</strong>
                  </div>
                  <p className="text-xs text-muted-foreground">{step.detail}</p>
                </div>
              </article>
              {index < FLOW_STEPS.length - 1 ? (
                <div className="hidden items-center text-muted-foreground/50 xl:flex" aria-hidden>
                  <ArrowRight className="size-4" />
                </div>
              ) : null}
            </Fragment>
          ))}
        </div>
      </AdminPanel>

      <KpiGrid>
        <KpiCard
          label="Empty bins"
          value={canViewInventory ? formatMetricValue(emptyBinTotal) : "-"}
          icon={Warehouse}
          accent
        />
        <KpiCard
          label="Bins in use"
          value={canViewInventory ? formatMetricValue(occupiedBinTotal) : "-"}
          icon={Boxes}
        />
        <KpiCard label="Total stock (SU)" value={formatMetricValue(storageUnitStockTotal)} icon={Package} />
        <KpiCard label="Pending putaway" value={formatMetricValue(pendingPutawayTotal)} icon={ClipboardList} />
      </KpiGrid>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <AdminPanel
            title="Empty bin preview"
            headerActions={
              <span className="text-xs font-medium text-muted-foreground">
                {canViewInventory ? `${emptyBinTotal} available` : "Hidden"}
              </span>
            }
          >
            {canViewInventory ? (
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Bin</AdminTableHeadCell>
                    <AdminTableHeadCell>Storage type</AdminTableHeadCell>
                    <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                    <AdminTableHeadCell>Status</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {emptyBins.length > 0 ? (
                    emptyBins.slice(0, 5).map((bin) => (
                      <TableRow key={bin.bin_id}>
                        <AdminTableCell>
                          <div className="font-medium">{bin.bin_code}</div>
                          <div className="text-xs text-muted-foreground">{bin.bin_name}</div>
                        </AdminTableCell>
                        <AdminTableCell>{bin.storage_type_code}</AdminTableCell>
                        <AdminTableCell>{bin.warehouse_code}</AdminTableCell>
                        <AdminTableCell>
                          <AdminPillBadge tone="success">Empty</AdminPillBadge>
                        </AdminTableCell>
                      </TableRow>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={4}>No empty bins are currently visible.</AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            ) : (
              <p className="px-5 py-4 text-sm text-muted-foreground">Inventory visibility is hidden for this role.</p>
            )}
          </AdminPanel>

          <AdminPanel title="Recent goods receipts">
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>GR no.</AdminTableHeadCell>
                  <AdminTableHeadCell>Supplier</AdminTableHeadCell>
                  <AdminTableHeadCell>Receipt date</AdminTableHeadCell>
                  <AdminTableHeadCell>Items (SU)</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {recentGoodsReceiptRows.length > 0 ? (
                  recentGoodsReceiptRows.map((document) => (
                    <TableRow key={document.id}>
                      <AdminTableCell className="font-medium">{document.document_no}</AdminTableCell>
                      <AdminTableCell>{document.supplier_name ?? document.supplier_code ?? "-"}</AdminTableCell>
                      <AdminTableCell>{formatDate(document.posting_date)}</AdminTableCell>
                      <AdminTableCell>
                        {formatMetricValue(document.total_quantity || String(document.item_count))}
                      </AdminTableCell>
                      <AdminTableCell>
                        <StatusBadge status={document.status} />
                      </AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={5}>No goods receipt documents are loaded yet.</AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminPanel>
        </div>

        <AdminPanel
          title="Bins currently in use"
          headerActions={
            <span className="text-xs font-medium text-muted-foreground">
              {canViewInventory ? `${occupiedBinTotal} stocked` : "Hidden"}
            </span>
          }
        >
          {canViewInventory ? (
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Bin</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Materials (SU)</AdminTableHeadCell>
                  <AdminTableHeadCell>Positions</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {occupiedBinSummaries.length > 0 ? (
                  occupiedBinSummaries.slice(0, 6).map((bin) => (
                    <TableRow key={bin.key}>
                      <AdminTableCell>
                        <div className="font-medium">{bin.binCode}</div>
                        <div className="text-xs text-muted-foreground">{bin.storageTypeCode}</div>
                      </AdminTableCell>
                      <AdminTableCell>{bin.warehouseCode}</AdminTableCell>
                      <AdminTableCell>{bin.materialCount}</AdminTableCell>
                      <AdminTableCell>{bin.stockPositions}</AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={4}>No occupied bins are currently visible.</AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            <p className="px-5 py-4 text-sm text-muted-foreground">Inventory visibility is hidden for this role.</p>
          )}
        </AdminPanel>
      </div>

      {pendingPrintItemsCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          {pendingPrintItemsCount.toLocaleString()} label print item(s) are waiting in the inbound queue.
        </p>
      ) : null}
    </div>
  );
}
