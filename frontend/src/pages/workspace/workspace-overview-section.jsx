import { Fragment, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Package,
  Printer,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { formatDate } from "./workspace-shared";

import {
  StorageCapacityDonutChart,
  GoodsReceiptTrendChart,
  TopMaterialsStockChart,
  OperationsTaskBacklogChart,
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
  canViewInventory = true,
  dashboardSummary,
  emptyBins = [],
  goodsReceipts = [],
  occupiedBinCount = 0,
  occupiedBinSummaries = [],
  pendingPrintItemsCount = 0,
  putawayTasksCount = 0,
  materials = [],
  tasks = [],
}) {
  const [emptyBinSearch, setEmptyBinSearch] = useState("");
  const [occupiedBinSearch, setOccupiedBinSearch] = useState("");

  const emptyBinTotal =
    dashboardSummary?.hierarchy.empty_bins_total ?? (Array.isArray(emptyBins) ? emptyBins.length : 0);
  const occupiedBinTotal =
    dashboardSummary?.hierarchy.occupied_bins_total ?? occupiedBinCount;

  const totalStockQty = useMemo(() => {
    const safeOccupied = Array.isArray(occupiedBinSummaries) ? occupiedBinSummaries : [];
    return safeOccupied.reduce((sum, b) => sum + Number(b.totalAvailableQty || 0), 0);
  }, [occupiedBinSummaries]);

  const storageUnitStockTotal = canViewInventory
    ? (dashboardSummary?.stock.storage_units_in_stock_total ?? (totalStockQty > 0 ? totalStockQty : occupiedBinCount ? occupiedBinCount : 0))
    : 0;

  const pendingPutawayTotal =
    dashboardSummary?.operations.putaway_tasks_open ?? putawayTasksCount;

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

  return (
    <div className="flex flex-col gap-6 pb-6">

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Empty Bins */}
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Empty Bins
            </span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
              <Warehouse className="size-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-tight text-blue-600">
              {canViewInventory ? formatMetricValue(emptyBinTotal) : "-"}
            </span>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-md">
              {canViewInventory ? `${formatMetricValue(emptyBinTotal)} Available` : "-"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-medium truncate">
            Ready for inbound putaway allocation
          </p>
        </div>

        {/* KPI 2: Bins in Use */}
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Bins in Use
            </span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
              <Boxes className="size-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
              {canViewInventory ? formatMetricValue(occupiedBinTotal) : "-"}
            </span>
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md">
              {canViewInventory ? `${formatMetricValue(occupiedBinTotal)} Occupied` : "-"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-medium truncate">
            Bins with active physical quant stock
          </p>
        </div>

        {/* KPI 3: Total Stock (SU) */}
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Stock (SU)
            </span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Package className="size-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
              {formatMetricValue(storageUnitStockTotal)}
            </span>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-md">
              Available
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-medium truncate">
            Total active storage units in warehouse
          </p>
        </div>

        {/* KPI 4: Pending Putaway */}
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Pending Putaway
            </span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
              <ClipboardList className="size-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
              {formatMetricValue(pendingPutawayTotal)}
            </span>
            {pendingPutawayTotal > 0 ? (
              <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md">
                Action Required
              </span>
            ) : (
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-md">
                Clear
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 font-medium truncate">
            Unconfirmed putaway tasks in queue
          </p>
        </div>
      </div>

      {/* Interactive Telemetry & Monitoring Graph Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <StorageCapacityDonutChart
          occupiedCount={occupiedBinTotal}
          emptyCount={emptyBinTotal}
        />
        <GoodsReceiptTrendChart
          goodsReceipts={goodsReceipts}
        />
        <TopMaterialsStockChart
          occupiedBinSummaries={occupiedBinSummaries}
          materials={materials}
        />
        <OperationsTaskBacklogChart
          putawayTasksCount={pendingPutawayTotal}
          tasks={tasks}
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
                placeholder="Search empty bins by code or warehouse..."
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
                  <AdminTableHeadCell className="w-[50%]">BIN</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[50%]">WAREHOUSE</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredEmptyBins.length > 0 ? (
                  filteredEmptyBins.map((bin) => (
                    <TableRow key={bin.bin_id || bin.bin_code} className="hover:bg-slate-50/80">
                      <AdminTableCell>
                        <div className="font-mono text-sm font-bold text-slate-900">
                          {bin.bin_code}
                        </div>
                        {bin.bin_name ? (
                          <div className="text-xs text-slate-500 font-medium">
                            {bin.bin_name}
                          </div>
                        ) : null}
                      </AdminTableCell>
                      <AdminTableCell>
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700">
                          <Building2 className="size-3 text-slate-400" />
                          {bin.warehouse_code || "WH-MAIN"}
                        </span>
                      </AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={2}>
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
                placeholder="Search occupied bins by code or material..."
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
                  <AdminTableHeadCell className="w-[30%]">BIN</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[30%]">WAREHOUSE</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-[40%]">MATERIAL(S)</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredOccupiedBins.length > 0 ? (
                  filteredOccupiedBins.map((bin) => (
                    <TableRow key={bin.binId || bin.binCode} className="hover:bg-slate-50/80">
                      <AdminTableCell>
                        <div className="font-mono text-sm font-bold text-slate-900">
                          {bin.binCode}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell>
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700">
                          <Building2 className="size-3 text-slate-400" />
                          {bin.warehouseCode || "WH-MAIN"}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell>
                        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-blue-700">
                          <Package className="size-3 text-blue-500" />
                          {bin.materialCodeDisplay ?? "—"}
                        </span>
                      </AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={3}>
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
        description="Latest inbound receiving document transactions"
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>GR NO.</AdminTableHeadCell>
              <AdminTableHeadCell>SUPPLIER</AdminTableHeadCell>
              <AdminTableHeadCell>RECEIPT DATE</AdminTableHeadCell>
              <AdminTableHeadCell>ITEMS (SU)</AdminTableHeadCell>
              <AdminTableHeadCell>STATUS</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {recentGoodsReceiptRows.length > 0 ? (
              recentGoodsReceiptRows.map((document) => (
                <TableRow key={document.id} className="hover:bg-slate-50/80">
                  <AdminTableCell className="font-mono text-sm font-bold text-slate-900">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell className="font-medium text-slate-700">
                    {document.supplier_name ?? document.supplier_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="text-slate-600 text-xs font-medium">
                    {formatDate(document.posting_date)}
                  </AdminTableCell>
                  <AdminTableCell className="font-mono text-xs font-bold text-slate-900">
                    {formatMetricValue(document.total_quantity || String(document.item_count))} SU
                  </AdminTableCell>
                  <AdminTableCell>
                    <AdminPillBadge tone="success" className="gap-1">
                      <CheckCircle2 className="size-3" />
                      Received
                    </AdminPillBadge>
                  </AdminTableCell>
                </TableRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={5}>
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
