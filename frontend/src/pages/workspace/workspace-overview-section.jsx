import { Fragment, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Package,
  Printer,
  RefreshCw,
  Truck,
  Warehouse,
  Activity,
  Sparkles,
  CheckCircle2,
  Clock,
  Search,
  TrendingUp,
  BoxSelect,
  PackageCheck,
  Building2,
  ChevronRight,
  ShieldCheck,
  Layers,
} from "lucide-react";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { DashboardStripCard, DashboardSummaryBar } from "@/components/dashboard/dashboard-insight-card";
import { DashboardLoading } from "@/components/dashboard/dashboard-loading";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Input } from "@/components/ui/input";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { formatDate, returnSourceStatus } from "./workspace-shared";

import {
  IssuedAndReservationChart,
  StorageCapacityDonutChart,
  GoodsReceiptTrendChart,
  StockStatusOverviewChart,
  TopMaterialsStockChart,
  MovementCountChart,
} from "@/components/dashboard/dashboard-charts";



function formatMetricValue(value) {
  if (typeof value === "number") {
    return value.toLocaleString();
  }
  const parsed = Number.parseFloat(value);
  if (Number.isFinite(parsed)) {
    return Number.isInteger(parsed)
      ? parsed.toLocaleString()
      : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }
  return value ?? "0";
}

function reservationMatchesWarehouse(reservation, warehouseCode) {
  const active = String(warehouseCode || "").trim().toUpperCase();
  if (!active) return true;
  return String(reservation?.warehouse_code || "").trim().toUpperCase() === active;
}

function isOpenIssueReservation(reservation) {
  if (String(reservation?.process_type || "").trim().toUpperCase() !== "ISSUE") {
    return false;
  }
  const status = String(reservation?.status || "").trim().toUpperCase();
  return status === "OPEN" || status === "IN_PROGRESS" || status === "PARTIAL";
}

function isReturnAgainstReservation(reservation) {
  // Partial return (RETURN) and fully returned (RETURNED) both add 1.
  const status = String(returnSourceStatus(reservation) || "").trim().toUpperCase();
  if (status === "RETURN" || status === "RETURNED") return true;

  const rawStatus = String(reservation?.status || "").trim().toUpperCase();
  if (rawStatus === "RETURN" || rawStatus === "RETURNED") return true;

  const items = Array.isArray(reservation?.items) ? reservation.items : [];
  return items.some((item) => Number(item?.returned_quantity ?? item?.returned_qty ?? 0) > 0);
}

function sortRecentGoodsReceipts(rows) {
  if (!Array.isArray(rows)) return [];
  return [...rows]
    .sort((left, right) => {
      const leftDate = Date.parse(left.posting_date ?? left.created_at ?? 0);
      const rightDate = Date.parse(right.posting_date ?? right.created_at ?? 0);
      return rightDate - leftDate;
    })
    .slice(0, 5);
}

export function WorkspaceOverviewSection({
  loading = false,
  canViewInventory = true,
  dashboardSummary,
  error = "",
  emptyBins = [],
  goodsReceipts = [],
  occupiedBinCount = 0,
  occupiedBinSummaries = [],
  inventoryQuants = [],
  pendingPrintItemsCount = 0,
  putawayTasksCount = 0,
  putawayTasks = [],
  putawayProgress = null,
  transferProgress = null,
  binTransfers = [],
  slTransferProgress = null,
  slTransfers = [],
  whTransferProgress = null,
  whTransfers = [],
  plantTransfers = [],
  materials = [],
  tasks = [],
  warehouseOrders = [],
  warehouseReservations = [],
  issueOrders = [],
  issueReservations = [],
  returnReservations = [],
  activeWarehouseCode = "",
  onNavigateToPage,
  onOpenGoodsReceipt,
  onRefresh,
}) {
  const [emptyBinSearch, setEmptyBinSearch] = useState("");
  const [occupiedBinSearch, setOccupiedBinSearch] = useState("");

  const issueAgainstReservationCount = useMemo(() => {
    return (Array.isArray(warehouseReservations) ? warehouseReservations : []).filter(
      (reservation) =>
        reservationMatchesWarehouse(reservation, activeWarehouseCode) &&
        isOpenIssueReservation(reservation),
    ).length;
  }, [activeWarehouseCode, warehouseReservations]);

  const returnAgainstReservationCount = useMemo(() => {
    return (Array.isArray(warehouseReservations) ? warehouseReservations : []).filter(
      (reservation) =>
        reservationMatchesWarehouse(reservation, activeWarehouseCode) &&
        isReturnAgainstReservation(reservation),
    ).length;
  }, [activeWarehouseCode, warehouseReservations]);

  const emptyBinTotal = dashboardSummary?.empty_bin_count ?? (Array.isArray(emptyBins) ? emptyBins.length : 0);
  const occupiedBinTotal = dashboardSummary?.occupied_bin_count ?? occupiedBinCount;
  const pendingPrintTotal = dashboardSummary?.pending_print_count ?? (Number(pendingPrintItemsCount) || 0);
  const pendingPutawayTotal = dashboardSummary?.pending_putaway_count ?? putawayTasksCount;

  const recentGoodsReceiptRows = useMemo(
    () => sortRecentGoodsReceipts(goodsReceipts),
    [goodsReceipts],
  );

  const filteredEmptyBins = useMemo(() => {
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
    const query = emptyBinSearch.trim().toLowerCase();
    if (!query) return safeEmpty.slice(0, 6);
    return safeEmpty
      .filter((b) =>
        [b.bin_code, b.bin_name, b.warehouse_code, b.storage_type_code]
          .join(" ")
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 6);
  }, [emptyBins, emptyBinSearch]);

  const filteredOccupiedBins = useMemo(() => {
    const safeOccupied = Array.isArray(occupiedBinSummaries) ? occupiedBinSummaries : [];
    const query = occupiedBinSearch.trim().toLowerCase();
    if (!query) return safeOccupied.slice(0, 6);
    return safeOccupied
      .filter((b) =>
        [b.binCode, b.warehouseCode, b.materialCodeDisplay]
          .join(" ")
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 6);
  }, [occupiedBinSummaries, occupiedBinSearch]);

  const totalBinsCount = emptyBinTotal + occupiedBinTotal;
  const occupancyPercentage = totalBinsCount > 0 ? Math.round((occupiedBinTotal / totalBinsCount) * 100) : 0;
  const availabilityPercentage = 100 - occupancyPercentage;

  const [dateRange, setDateRange] = useState(() => {
    const toLocalIso = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const today = new Date();
    const thirtyDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30);
    return {
      fromDate: toLocalIso(thirtyDaysAgo),
      toDate: toLocalIso(today),
    };
  });

  if (loading) return <DashboardLoading />;
  if (error) return <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>;

  const kpis = [
    { key: "empty-bin", title: "Empty Bin", value: canViewInventory ? formatMetricValue(emptyBinTotal) : "-", accent: "var(--status-info)", icon: Warehouse, page: "empty-bins", label: "View Empty Bin" },
    { key: "bin-in-use", title: "Bin in Use", value: canViewInventory ? formatMetricValue(occupiedBinTotal) : "-", accent: "var(--status-accent)", icon: Boxes, page: "stock-view", label: "View Bin Stock" },
    { key: "label-print", title: "Pending Label Print", value: formatMetricValue(pendingPrintTotal), accent: "var(--status-success)", icon: Printer, page: "label-print", label: "View Label Print" },
    { key: "putaway", title: "Pending Putaway", value: formatMetricValue(pendingPutawayTotal), accent: "var(--primary)", icon: ClipboardList, page: "putaway", label: "View Putaway" },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pb-2">
      <div className="app-list-page-header flex flex-wrap items-center justify-between gap-3">
        <h1 className="app-page-heading">Operation Overview</h1>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <DateRangePicker
            fromDate={dateRange.fromDate}
            toDate={dateRange.toDate}
            onChange={setDateRange}
            showClearButton={false}
            align="end"
          />
          <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 bg-card" onClick={onRefresh}>
            <RefreshCw className="size-3.5" aria-hidden />
            Refresh
          </Button>
        </div>
      </div>

      <DashboardSummaryBar>
        {kpis.map((kpi) => (
          <div
            key={kpi.key}
            role="button"
            tabIndex={0}
            title={kpi.label}
            onClick={() => onNavigateToPage?.(kpi.page)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") onNavigateToPage?.(kpi.page);
            }}
            className="block cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <DashboardStripCard title={kpi.title} value={kpi.value} accent={kpi.accent} icon={kpi.icon} />
          </div>
        ))}
      </DashboardSummaryBar>

      {/* Charts — 2-column grid matching Takeda dashboard layout, no clipping */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 [&>*]:min-h-[21rem]">
        <IssuedAndReservationChart
          fromDate={dateRange.fromDate}
          toDate={dateRange.toDate}
          dailyRows={dashboardSummary?.reservation_daily}
          warehouseReservations={warehouseReservations}
          activeWarehouseCode={activeWarehouseCode}
          issueReservationCount={issueAgainstReservationCount}
          returnReservationCount={returnAgainstReservationCount}
          onNavigateToPage={onNavigateToPage}
        />
        <StockStatusOverviewChart
          serverCounts={dashboardSummary?.stock_status}
          occupiedBinSummaries={occupiedBinSummaries}
          inventoryQuants={inventoryQuants}
          materials={materials}
          activeWarehouseCode={activeWarehouseCode}
          onNavigateToPage={onNavigateToPage}
        />
        <GoodsReceiptTrendChart
          fromDate={dateRange.fromDate}
          toDate={dateRange.toDate}
          goodsReceipts={dashboardSummary?.receipt_daily ?? goodsReceipts}
          onNavigateToPage={onNavigateToPage}
        />
        <MovementCountChart
          fromDate={dateRange.fromDate}
          toDate={dateRange.toDate}
          dailyRows={dashboardSummary?.movement_daily}
          putawayTasks={putawayTasks}
          goodsReceipts={goodsReceipts}
          binTransfers={binTransfers}
          slTransfers={slTransfers}
          whTransfers={whTransfers}
          plantTransfers={plantTransfers}
          warehouseReservations={warehouseReservations}
          onNavigateToPage={onNavigateToPage}
        />
      </div>

      {/*
      ========================================================================
      DATA TABLES LISTS SECTION (COMMENTED OUT PER USER REQUEST)
      ========================================================================
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 bg-slate-50/50">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Empty Bin Preview
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Free bins ready for receiving allocation
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                {emptyBinTotal} available
              </span>
            </div>
          </div>

          <div className="p-3 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Search by Bin, Warehouse..."
                className="h-8 pl-8 text-xs bg-slate-50/50 border-slate-200"
                value={emptyBinSearch}
                onChange={(e) => setEmptyBinSearch(e.target.value)}
              />
            </div>
          </div>

          {canViewInventory ? (
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[45%]">BIN</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[40%]">WAREHOUSE</AdminTableHeadCell>
                  <AdminTableHeadCell>ACTION</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredEmptyBins.length > 0 ? (
                  filteredEmptyBins.map((bin, idx) => (
                    <TableRow
                      key={bin.bin_id || bin.bin_code}
                    >
                      <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                        {idx + 1}
                      </AdminTableCell>
                      <AdminTableCell>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {bin.bin_code}
                        </div>
                        {bin.bin_name ? (
                          <div className="text-xs text-slate-400">
                            {bin.bin_name}
                          </div>
                        ) : null}
                      </AdminTableCell>
                      <AdminTableCell>
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-normal text-slate-700">
                          <Building2 className="size-3 text-slate-400" />
                          {bin.warehouse_code || "WH-MAIN"}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-7 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("empty-bins");
                          }}
                        >
                          Details
                        </Button>
                      </AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={4}>
                    No matching empty bins found.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            <p className="px-5 py-4 text-sm text-slate-500">
              Inventory visibility is hidden for this role.
            </p>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 bg-slate-50/50">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Bins Currently in Use
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Bins holding active inventory quants
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                {occupiedBinTotal} stocked
              </span>
            </div>
          </div>

          <div className="p-3 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Search by Bin, Warehouse, Material Code..."
                className="h-8 pl-8 text-xs bg-slate-50/50 border-slate-200"
                value={occupiedBinSearch}
                onChange={(e) => setOccupiedBinSearch(e.target.value)}
              />
            </div>
          </div>

          {canViewInventory ? (
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[30%]">BIN</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[30%]">WAREHOUSE</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[30%]">MATERIAL CODE(S)</AdminTableHeadCell>
                  <AdminTableHeadCell>ACTION</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredOccupiedBins.length > 0 ? (
                  filteredOccupiedBins.map((bin, idx) => (
                    <TableRow
                      key={bin.binId || bin.binCode}
                    >
                      <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                        {idx + 1}
                      </AdminTableCell>
                      <AdminTableCell>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {bin.binCode}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell>
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-normal text-slate-700">
                          <Building2 className="size-3 text-slate-400" />
                          {bin.warehouseCode || "WH-MAIN"}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell>
                        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-normal text-blue-700">
                          <Package className="size-3 text-blue-500" />
                          {bin.materialCodeDisplay ?? "—"}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-7 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("stock-view");
                          }}
                        >
                          Details
                        </Button>
                      </AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={5}>
                    No matching stocked bins found.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            <p className="px-5 py-4 text-sm text-slate-500">
              Inventory visibility is hidden for this role.
            </p>
          )}
        </div>
      </div>

      <AdminPanel
        title="Recent Goods Receipts Log"
        description="Latest Inbound Receiving Document Transactions"
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>GR No.</AdminTableHeadCell>
              <AdminTableHeadCell>SUPPLIER</AdminTableHeadCell>
              <AdminTableHeadCell>POSTING DATE</AdminTableHeadCell>
              <AdminTableHeadCell>ITEMS (SU)</AdminTableHeadCell>
              <AdminTableHeadCell>STATUS</AdminTableHeadCell>
              <AdminTableHeadCell>ACTION</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {recentGoodsReceiptRows.length > 0 ? (
              recentGoodsReceiptRows.map((document, idx) => (
                <TableRow
                  key={document.id}
                >
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.supplier_name ?? document.supplier_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {formatDate(document.posting_date)}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatMetricValue(document.total_quantity || String(document.item_count))} SU
                  </AdminTableCell>
                  <AdminTableCell>
                    <AdminPillBadge tone="success" className="gap-1">
                      <CheckCircle2 className="size-3" />
                      Received
                    </AdminPillBadge>
                  </AdminTableCell>
                  <AdminTableCell>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onOpenGoodsReceipt) {
                          onOpenGoodsReceipt(document);
                        } else {
                          onNavigateToPage?.("goods-receipts");
                        }
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </TableRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={7}>
                No recent goods receipt records loaded yet.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminPanel>
      */}
    </div>
  );
}
