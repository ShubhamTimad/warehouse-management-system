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
import { formatDate, returnSourceStatus } from "./workspace-shared";

import {
  IssuedAndReservationChart,
  StorageCapacityDonutChart,
  GoodsReceiptTrendChart,
  StockStatusOverviewChart,
  TopMaterialsStockChart,
  MovementCountChart,
  MaterialsRequiringAttentionTable,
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

function DashboardOverviewSkeleton() {
  return (
    <div className="flex flex-col gap-2 pb-2" aria-busy="true" aria-label="Loading dashboard">
      {/* 4 KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Empty Bin */}
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-20 rounded bg-slate-200" />
            <div className="size-6 rounded-md border border-slate-200 bg-slate-100" />
          </div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <div className="h-5 w-10 rounded bg-slate-200" />
          </div>
        </div>

        {/* KPI 2: Bin in Use */}
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-20 rounded bg-slate-200" />
            <div className="size-6 rounded-md border border-slate-200 bg-slate-100" />
          </div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <div className="h-5 w-10 rounded bg-slate-200" />
          </div>
        </div>

        {/* KPI 3: Pending Label Print */}
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-32 rounded bg-slate-200" />
            <div className="size-6 rounded-md border border-slate-200 bg-slate-100" />
          </div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <div className="h-5 w-10 rounded bg-slate-200" />
          </div>
        </div>

        {/* KPI 4: Pending Putaway */}
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-28 rounded bg-slate-200" />
            <div className="size-6 rounded-md border border-slate-200 bg-slate-100" />
          </div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <div className="h-5 w-10 rounded bg-slate-200" />
          </div>
        </div>
      </div>

      {/* 4 Charts Grid (2 Donut Charts & 2 Bar Graphs) */}
      <div className="grid grid-cols-1 items-stretch gap-2 lg:grid-cols-2 [&>*]:h-[18rem] [&>*]:overflow-hidden xl:[&>*]:h-[20rem] 2xl:[&>*]:h-[24rem]">
        {/* 1. Material Reservation Donut Chart Skeleton */}
        <div className="flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs xl:p-3.5">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-1.5">
            <div className="flex items-center gap-2">
              <div className="size-6 rounded-lg border border-slate-200 bg-slate-100 xl:size-7" />
              <div className="h-4 w-36 rounded bg-slate-200" />
            </div>
            {/* Dropdown Button Skeleton */}
            <div className="h-7 w-24 rounded-lg border border-slate-200 bg-slate-50" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-1 lg:flex-row lg:gap-4 xl:gap-6">
            {/* Donut ring */}
            <div className="relative flex size-28 shrink-0 items-center justify-center rounded-full border-[18px] border-slate-100 bg-white xl:size-32 2xl:size-40">
              <div className="flex flex-col items-center gap-0.5">
                <div className="h-5 w-10 rounded bg-slate-200" />
                <div className="h-2.5 w-8 rounded bg-slate-100" />
              </div>
            </div>
            {/* 2 Breakdown Cards: Issue Against Reservation & Return Against Reservation */}
            <div className="flex w-full max-w-md flex-col gap-1.5">
              <div className="flex h-9 items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-1.5 xl:h-10">
                <div className="flex items-center gap-2">
                  <div className="size-3 rounded-full bg-slate-300" />
                  <div className="h-3 w-36 rounded bg-slate-200" />
                </div>
                <div className="h-3 w-8 rounded bg-slate-200" />
              </div>
              <div className="flex h-9 items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-1.5 xl:h-10">
                <div className="flex items-center gap-2">
                  <div className="size-3 rounded-full bg-slate-300" />
                  <div className="h-3 w-36 rounded bg-slate-200" />
                </div>
                <div className="h-3 w-8 rounded bg-slate-200" />
              </div>
            </div>
          </div>
        </div>

        {/* 2. Goods Receipt Trend Bar Chart Skeleton */}
        <div className="flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs xl:p-3.5">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-1.5">
            <div className="flex items-center gap-2">
              <div className="size-6 rounded-lg border border-slate-200 bg-slate-100 xl:size-7" />
              <div className="h-4 w-40 rounded bg-slate-200" />
            </div>
            {/* Single Dropdown Button */}
            <div className="h-7 w-20 rounded-lg border border-slate-200 bg-slate-50" />
          </div>
          {/* SVG-like Bar Chart with Y-axis and grid lines */}
          <div className="flex min-h-0 flex-1 flex-col justify-end pt-3 pb-1">
            <div className="relative flex flex-1 items-end justify-between gap-2 border-b border-slate-100 px-3 pb-1">
              {/* Y Axis ticks */}
              <div className="absolute left-1 top-2 bottom-6 flex flex-col justify-between text-[9px]">
                <div className="h-2 w-3 rounded bg-slate-200" />
                <div className="h-2 w-3 rounded bg-slate-200" />
                <div className="h-2 w-3 rounded bg-slate-200" />
              </div>
              {/* 7 Bars */}
              <div className="ml-5 flex flex-1 items-end justify-between gap-2 h-full pb-1">
                {[45, 75, 35, 90, 60, 80, 50].map((heightPct, idx) => (
                  <div key={idx} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[28px] rounded-t bg-slate-200"
                    />
                  </div>
                ))}
              </div>
            </div>
            {/* X Axis Day Labels */}
            <div className="ml-5 mt-2 flex justify-between px-2">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, idx) => (
                <div key={idx} className="h-2.5 w-6 rounded bg-slate-100" />
              ))}
            </div>
          </div>
        </div>

        {/* 3. Stock Status Overview Donut Chart Skeleton */}
        <div className="flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs xl:p-3.5">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-1.5">
            <div className="flex items-center gap-2">
              <div className="size-6 rounded-lg border border-slate-200 bg-slate-100 xl:size-7" />
              <div className="h-4 w-40 rounded bg-slate-200" />
            </div>
            {/* Real component has no right button */}
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-1 lg:flex-row lg:gap-4 xl:gap-6">
            {/* Donut ring */}
            <div className="relative flex size-28 shrink-0 items-center justify-center rounded-full border-[18px] border-slate-100 bg-white xl:size-32 2xl:size-40">
              <div className="flex flex-col items-center gap-0.5">
                <div className="h-5 w-10 rounded bg-slate-200" />
                <div className="h-2.5 w-14 rounded bg-slate-100" />
              </div>
            </div>
            {/* Exactly 2 Breakdown Cards: Low Stock & Out of Stock */}
            <div className="flex w-full max-w-md flex-col gap-1.5">
              <div className="flex h-9 items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-1.5 xl:h-10">
                <div className="flex items-center gap-2">
                  <div className="size-3 rounded-full bg-slate-300" />
                  <div className="h-3 w-20 rounded bg-slate-200" />
                </div>
                <div className="h-3 w-8 rounded bg-slate-200" />
              </div>
              <div className="flex h-9 items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-1.5 xl:h-10">
                <div className="flex items-center gap-2">
                  <div className="size-3 rounded-full bg-slate-300" />
                  <div className="h-3 w-24 rounded bg-slate-200" />
                </div>
                <div className="h-3 w-8 rounded bg-slate-200" />
              </div>
            </div>
          </div>
        </div>

        {/* 4. Movement Count Multi-Bar Graph Skeleton */}
        <div className="flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs xl:p-3.5">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-1.5">
            <div className="flex items-center gap-2">
              <div className="size-6 rounded-lg border border-slate-200 bg-slate-100 xl:size-7" />
              <div className="h-4 w-36 rounded bg-slate-200" />
            </div>
            {/* Date Inputs Skeleton */}
            <div className="flex items-center gap-2">
              <div className="h-6 w-20 rounded-md border border-slate-200 bg-slate-50" />
              <div className="h-6 w-20 rounded-md border border-slate-200 bg-slate-50" />
            </div>
          </div>
          {/* 6 Category Legend Chips at top */}
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            {["Putaway", "Goods Receipt", "Bin Transfer", "Storage Location", "Warehouse", "Plant"].map((_, idx) => (
              <div key={idx} className="flex items-center gap-1 py-0.5">
                <div className="size-2 rounded-full bg-slate-300" />
                <div className="h-2.5 w-12 rounded bg-slate-100" />
              </div>
            ))}
          </div>
          {/* Bar Chart Canvas with Y-axis & 6 vertical bars */}
          <div className="mt-1.5 flex min-h-0 flex-1 gap-1.5">
            <div className="flex h-full w-4 flex-col justify-between pb-0.5 pt-4">
              <div className="h-2 w-3 rounded bg-slate-200" />
              <div className="h-2 w-3 rounded bg-slate-200" />
              <div className="h-2 w-3 rounded bg-slate-200" />
            </div>
            <div className="relative min-h-0 flex-1 border-b border-l border-slate-200">
              <div className="flex h-full items-end justify-evenly gap-2 px-1 pb-0 pt-4 xl:gap-3 xl:px-2">
                {[65, 40, 85, 30, 75, 50].map((hPct, idx) => (
                  <div key={idx} className="flex flex-col items-center h-full justify-end w-full max-w-[28px]">
                    <div
                      style={{ height: `${hPct}%` }}
                      className="w-full rounded-t bg-slate-200"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Materials Requiring Attention Table Skeleton */}
      <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs xl:p-6">
        {/* Table Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 xl:pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="h-4 w-52 rounded bg-slate-200" />
            <div className="flex items-center gap-1.5">
              <div className="h-6 w-16 rounded-md bg-slate-200" />
              <div className="h-6 w-24 rounded-md bg-slate-100" />
              <div className="h-6 w-28 rounded-md bg-slate-100" />
            </div>
          </div>
          <div className="h-4 w-36 rounded bg-slate-100" />
        </div>

        {/* Real Table Structure */}
        <div className="my-2 overflow-x-auto rounded-lg border border-slate-200/80">
          <table className="w-full text-left text-sm text-slate-800">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/90">
                <th className="px-5 py-3.5"><div className="h-3 w-20 rounded bg-slate-200" /></th>
                <th className="px-5 py-3.5"><div className="h-3 w-32 rounded bg-slate-200" /></th>
                <th className="px-5 py-3.5"><div className="h-3 w-16 rounded bg-slate-200" /></th>
                <th className="px-5 py-3.5"><div className="h-3 w-18 rounded bg-slate-200" /></th>
                <th className="px-5 py-3.5"><div className="h-3 w-10 rounded bg-slate-200" /></th>
                <th className="px-5 py-3.5"><div className="h-3 w-16 rounded bg-slate-200" /></th>
                <th className="px-5 py-3.5"><div className="h-3 w-20 rounded bg-slate-200" /></th>
                <th className="px-5 py-3.5"><div className="h-3 w-14 rounded bg-slate-200" /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="px-5 py-3.5"><div className="h-3.5 w-16 rounded bg-slate-200" /></td>
                  <td className="px-5 py-3.5"><div className="h-3.5 w-40 rounded bg-slate-200" /></td>
                  <td className="px-5 py-3.5"><div className="h-3.5 w-20 rounded bg-slate-100" /></td>
                  <td className="px-5 py-3.5"><div className="h-3.5 w-12 rounded bg-slate-200" /></td>
                  <td className="px-5 py-3.5"><div className="h-3.5 w-8 rounded bg-slate-100" /></td>
                  <td className="px-5 py-3.5"><div className="h-3.5 w-12 rounded bg-slate-100" /></td>
                  <td className="px-5 py-3.5"><div className="h-3.5 w-12 rounded bg-slate-100" /></td>
                  <td className="px-5 py-3.5">
                    <div className="h-5 w-20 rounded-md bg-slate-100" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Skeleton */}
        <div className="flex items-center justify-between pt-2">
          <div className="h-3 w-36 rounded bg-slate-100" />
          <div className="flex gap-1.5">
            <div className="h-6 w-14 rounded-md border border-slate-200 bg-slate-50" />
            <div className="h-6 w-14 rounded-md border border-slate-200 bg-slate-50" />
          </div>
        </div>
      </div>
    </div>
  );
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
}) {
  const [emptyBinSearch, setEmptyBinSearch] = useState("");
  const [occupiedBinSearch, setOccupiedBinSearch] = useState("");
  const [stockStatusFilter, setStockStatusFilter] = useState("all"); // "all" | "Low Stock" | "Out of Stock"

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

  if (loading) return <DashboardOverviewSkeleton />;
  if (error) return <p role="alert" className="rounded-lg border p-4 text-red-600">{error}</p>;

  return (
    <div className="flex flex-col gap-2 pb-2">

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Empty Bins */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateToPage?.("empty-bins")}
          className="group relative cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 transition-all hover:border-blue-400 hover:shadow-md focus:outline-hidden"
          title="Click to view Empty Bins"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wider text-black transition-colors group-hover:text-blue-600">
              Empty Bin
            </span>

            <div className="flex size-6 items-center justify-center rounded-md border border-blue-100 bg-blue-50 text-blue-600 transition-transform group-hover:scale-110">
              <Warehouse className="size-3.5" />
            </div>
          </div>

          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="text-base font-bold tracking-tight text-black">
              {canViewInventory ? formatMetricValue(emptyBinTotal) : "-"}
            </span>
          </div>
        </div>

        {/* KPI 2: Bins in Use */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateToPage?.("stock-view")}
          className="group relative cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 transition-all hover:border-indigo-400 hover:shadow-md focus:outline-hidden"
          title="Click to view Bin Stock"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wider text-black transition-colors group-hover:text-indigo-600">
              Bin in Use
            </span>

            <div className="flex size-6 items-center justify-center rounded-md border border-indigo-100 bg-indigo-50 text-indigo-600 transition-transform group-hover:scale-110">
              <Boxes className="size-3.5" />
            </div>
          </div>

          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="text-base font-bold tracking-tight text-black">
              {canViewInventory ? formatMetricValue(occupiedBinTotal) : "-"}
            </span>
          </div>
        </div>

        {/* KPI 3: Pending Print */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateToPage?.("label-print")}
          className="group relative cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 transition-all hover:border-emerald-400 hover:shadow-md focus:outline-hidden"
          title="Click to view Label Print"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wider text-black transition-colors group-hover:text-emerald-600">
              Pending Label Print
            </span>

            <div className="flex size-6 items-center justify-center rounded-md border border-emerald-100 bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-110">
              <Printer className="size-3.5" />
            </div>
          </div>

          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="text-base font-bold tracking-tight text-black">
              {formatMetricValue(pendingPrintTotal)}
            </span>
          </div>
        </div>

        {/* KPI 4: Pending Putaway */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateToPage?.("putaway")}
          className="group relative cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 transition-all hover:border-slate-300 hover:shadow-md focus:outline-hidden"
          title="Click to view Putaway"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wider text-black transition-colors group-hover:text-slate-800">
              Pending Putaway
            </span>

            <div className="flex size-6 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-700 transition-transform group-hover:scale-110">
              <ClipboardList className="size-3.5" />
            </div>
          </div>

          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="text-base font-bold tracking-tight text-black">
              {formatMetricValue(pendingPutawayTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Charts — large cards, contained so they don’t overlap the list */}
      <div className="grid grid-cols-1 items-stretch gap-2 lg:grid-cols-2 [&>*]:h-[18rem] [&>*]:overflow-hidden xl:[&>*]:h-[20rem] 2xl:[&>*]:h-[24rem]">
        <IssuedAndReservationChart
          dailyRows={dashboardSummary?.reservation_daily}
          warehouseReservations={warehouseReservations}
          activeWarehouseCode={activeWarehouseCode}
          issueReservationCount={issueAgainstReservationCount}
          returnReservationCount={returnAgainstReservationCount}
          onNavigateToPage={onNavigateToPage}
        />
        <GoodsReceiptTrendChart
          goodsReceipts={dashboardSummary?.receipt_daily ?? goodsReceipts}
          onNavigateToPage={onNavigateToPage}
        />
        <StockStatusOverviewChart
          serverCounts={dashboardSummary?.stock_status}
          occupiedBinSummaries={occupiedBinSummaries}
          inventoryQuants={inventoryQuants}
          materials={materials}
          activeWarehouseCode={activeWarehouseCode}
          onNavigateToPage={onNavigateToPage}
          selectedStatusFilter={stockStatusFilter}
          onSelectStatusFilter={setStockStatusFilter}
        />
        <MovementCountChart
          dailyRows={dashboardSummary?.movement_daily}
          putawayTasks={putawayTasks}
          goodsReceipts={goodsReceipts}
          binTransfers={binTransfers}
          slTransfers={slTransfers}
          whTransfers={whTransfers}
          plantTransfers={plantTransfers}
          onNavigateToPage={onNavigateToPage}
        />
      </div>

      {/* Materials Requiring Attention — paginated list, no inner scroller */}
      <MaterialsRequiringAttentionTable
        serverEnabled={Boolean(dashboardSummary?.material_attention_allowed && canViewInventory)}
        inventoryQuants={inventoryQuants}
        occupiedBinSummaries={occupiedBinSummaries}
        materials={materials}
        activeWarehouseCode={activeWarehouseCode}
        onNavigateToPage={onNavigateToPage}
        statusFilter={stockStatusFilter}
        onStatusFilterChange={setStockStatusFilter}
      />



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
        description="Latest inbound receiving document transactions"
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
