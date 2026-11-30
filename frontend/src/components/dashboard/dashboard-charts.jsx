import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardList,
  Info,
  Layers,
  Package,
  PieChart,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

function isoDay(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function returnSourceStatus(source) {
  const items = Array.isArray(source?.items) ? source.items : [];
  let returned = 0;
  let netIssued = 0;

  for (const item of items) {
    const issuedQty = Number(item?.issued_quantity ?? 0);
    const returnedQty = Number(item?.returned_quantity ?? 0);
    const net =
      item?.net_issued_quantity != null
        ? Number(item.net_issued_quantity)
        : Math.max(0, issuedQty - returnedQty);

    returned += Number.isFinite(returnedQty) ? returnedQty : 0;
    netIssued += Number.isFinite(net) ? net : 0;
  }

  if (returned > 0 && netIssued <= 0) {
    return "RETURNED";
  }
  if (returned > 0) {
    return "RETURN";
  }

  const base = String(source?.status || "OPEN").toUpperCase();
  return base === "PARTIAL" ? "OPEN" : base;
}

function isOpenIssueReservation(reservation) {
  if (String(reservation?.process_type || "").trim().toUpperCase() !== "ISSUE") {
    return false;
  }
  const status = String(reservation?.status || "").trim().toUpperCase();
  return status === "OPEN" || status === "IN_PROGRESS" || status === "PARTIAL";
}

function isReturnAgainstReservation(reservation) {
  const status = String(returnSourceStatus(reservation) || "").trim().toUpperCase();
  if (status === "RETURN" || status === "RETURNED") return true;

  const rawStatus = String(reservation?.status || "").trim().toUpperCase();
  if (rawStatus === "RETURN" || rawStatus === "RETURNED") return true;

  const items = Array.isArray(reservation?.items) ? reservation.items : [];
  return items.some((item) => Number(item?.returned_quantity ?? item?.returned_qty ?? 0) > 0);
}

function reservationMatchesWarehouse(reservation, warehouseCode) {
  const active = String(warehouseCode || "").trim().toUpperCase();
  if (!active) return true;
  return String(reservation?.warehouse_code || "").trim().toUpperCase() === active;
}

function getReservationIsoDate(reservation) {
  if (!reservation) return "";
  const raw = reservation.reservation_date || reservation.created_at || reservation.date;
  if (!raw) return "";
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  return isoDay(raw);
}

function getTimeframeDates(timeframe) {
  if (!timeframe || timeframe === "all") return {};
  const now = new Date();
  const nowYear = now.getFullYear();
  const nowMonth = String(now.getMonth() + 1).padStart(2, "0");
  const todayIso = `${nowYear}-${nowMonth}-${String(now.getDate()).padStart(2, "0")}`;

  if (timeframe === "day") {
    return { fromDate: todayIso, toDate: todayIso };
  }

  if (timeframe === "week") {
    const currentDay = now.getDay();
    const distanceToMonday = (currentDay + 6) % 7;
    const monday = new Date(nowYear, now.getMonth(), now.getDate() - distanceToMonday);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const mondayIso = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
    const sundayIso = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, "0")}-${String(sunday.getDate()).padStart(2, "0")}`;
    return { fromDate: mondayIso, toDate: sundayIso };
  }

  if (timeframe === "month") {
    const lastDayOfMonth = new Date(nowYear, now.getMonth() + 1, 0).getDate();
    const monthStartIso = `${nowYear}-${nowMonth}-01`;
    const monthEndIso = `${nowYear}-${nowMonth}-${String(lastDayOfMonth).padStart(2, "0")}`;
    return { fromDate: monthStartIso, toDate: monthEndIso };
  }

  return {};
}

function isReservationInTimeframe(reservation, timeframe) {
  if (!timeframe || timeframe === "all") return true;
  const dayStr = getReservationIsoDate(reservation);
  if (!dayStr) return false;

  const now = new Date();
  const nowYear = now.getFullYear();
  const nowMonth = String(now.getMonth() + 1).padStart(2, "0");
  const todayIso = `${nowYear}-${nowMonth}-${String(now.getDate()).padStart(2, "0")}`;

  if (timeframe === "day") {
    return dayStr === todayIso;
  }

  if (timeframe === "week") {
    const currentDay = now.getDay();
    const distanceToMonday = (currentDay + 6) % 7;
    const monday = new Date(nowYear, now.getMonth(), now.getDate() - distanceToMonday);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const mondayIso = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
    const sundayIso = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, "0")}-${String(sunday.getDate()).padStart(2, "0")}`;
    return dayStr >= mondayIso && dayStr <= sundayIso;
  }

  if (timeframe === "month") {
    const lastDayOfMonth = new Date(nowYear, now.getMonth() + 1, 0).getDate();
    const monthStartIso = `${nowYear}-${nowMonth}-01`;
    const monthEndIso = `${nowYear}-${nowMonth}-${String(lastDayOfMonth).padStart(2, "0")}`;
    return dayStr >= monthStartIso && dayStr <= monthEndIso;
  }

  return true;
}

/**
 * 1. Storage Bin Capacity Donut Chart Component
 */
/**
 * 1. Issued and Reservation Against Order Donut Chart Component
 */
export function IssuedAndReservationChart({
  warehouseReservations = [],
  activeWarehouseCode = "",
  issueReservationCount = 0,
  returnReservationCount = 0,
  onNavigateToPage,
  className,
}) {
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const [timeframe, setTimeframe] = useState("day"); // "day" | "week" | "month" | "all"

  const { issueCount, returnCount } = useMemo(() => {
    const reservations = Array.isArray(warehouseReservations) ? warehouseReservations : [];
    if (reservations.length === 0) {
      if (timeframe === "all") {
        return {
          issueCount: Number(issueReservationCount) || 0,
          returnCount: Number(returnReservationCount) || 0,
        };
      }
      return {
        issueCount: 0,
        returnCount: 0,
      };
    }

    const filtered = reservations.filter(
      (reservation) =>
        reservationMatchesWarehouse(reservation, activeWarehouseCode) &&
        isReservationInTimeframe(reservation, timeframe),
    );

    const issues = filtered.filter(isOpenIssueReservation).length;
    const returns = filtered.filter(isReturnAgainstReservation).length;

    return {
      issueCount: issues,
      returnCount: returns,
    };
  }, [
    warehouseReservations,
    activeWarehouseCode,
    timeframe,
    issueReservationCount,
    returnReservationCount,
  ]);

  const total = issueCount + returnCount;

  // SVG Donut Calculations — solid orange (issue) and blue (return)
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const issueLength =
    total > 0
      ? (issueCount / total) * circumference
      : issueCount > 0
        ? circumference
        : 0;
  const returnLength =
    total > 0
      ? (returnCount / total) * circumference
      : returnCount > 0
        ? circumference
        : 0;

  return (
    <div
      className={cn(
        "flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs transition-all hover:shadow-md xl:p-3.5",
        className,
      )}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-1.5">
        <div className="flex items-center gap-2">
          <div className="flex size-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 xl:size-7">
            <ClipboardList className="size-3.5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 xl:text-[15px]">
            Material Reservation
          </h3>
        </div>

        {/* Clean Dropdown with V Down Arrow (Day, Week, Month, Overall) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 rounded-lg border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 hover:border-slate-300"
            >
              <span>
                {timeframe === "day"
                  ? "Day"
                  : timeframe === "week"
                    ? "Week"
                    : timeframe === "month"
                      ? "Month"
                      : "Overall"}
              </span>
              <ChevronDown className="size-3.5 text-slate-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-32 p-1">
            <DropdownMenuItem
              className={cn(
                "cursor-pointer text-xs font-medium",
                timeframe === "day" &&
                  "bg-blue-50 font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              )}
              onClick={() => {
                setTimeframe("day");
                setHoveredSegment(null);
              }}
            >
              Day
            </DropdownMenuItem>
            <DropdownMenuItem
              className={cn(
                "cursor-pointer text-xs font-medium",
                timeframe === "week" &&
                  "bg-blue-50 font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              )}
              onClick={() => {
                setTimeframe("week");
                setHoveredSegment(null);
              }}
            >
              Week
            </DropdownMenuItem>
            <DropdownMenuItem
              className={cn(
                "cursor-pointer text-xs font-medium",
                timeframe === "month" &&
                  "bg-blue-50 font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              )}
              onClick={() => {
                setTimeframe("month");
                setHoveredSegment(null);
              }}
            >
              Month
            </DropdownMenuItem>
            <DropdownMenuItem
              className={cn(
                "cursor-pointer text-xs font-medium",
                timeframe === "all" &&
                  "bg-blue-50 font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              )}
              onClick={() => {
                setTimeframe("all");
                setHoveredSegment(null);
              }}
            >
              Overall
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-1 lg:flex-row lg:gap-4 xl:gap-6">
        {/* Donut SVG Ring */}
        <div className="relative flex size-28 shrink-0 items-center justify-center xl:size-32 2xl:size-40">
          <svg className="size-full -rotate-90" viewBox="0 0 160 160">
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="20"
            />
            {returnLength > 0 ? (
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="#3b82f6"
                strokeWidth={hoveredSegment === "return" ? 24 : 20}
                strokeDasharray={`${returnLength} ${circumference}`}
                strokeDashoffset={-issueLength}
                fill="none"
                className="cursor-pointer transition-all duration-300 hover:opacity-90"
                onMouseEnter={() => setHoveredSegment("return")}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => {
                  const dates = getTimeframeDates(timeframe);
                  onNavigateToPage?.("return-reservation", { tab: "return", ...dates });
                }}
              />
            ) : null}
            {issueLength > 0 ? (
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="#f97316"
                strokeWidth={hoveredSegment === "issue" ? 24 : 20}
                strokeDasharray={`${issueLength} ${circumference}`}
                strokeDashoffset={0}
                fill="none"
                className="cursor-pointer transition-all duration-300 hover:opacity-90"
                onMouseEnter={() => setHoveredSegment("issue")}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => {
                  const dates = getTimeframeDates(timeframe);
                  onNavigateToPage?.("issue-reservation", dates);
                }}
              />
            ) : null}
          </svg>

          {/* Center Info Text */}
          <div
            className="absolute flex flex-col items-center justify-center text-center cursor-pointer"
            onClick={() => {
              const dates = getTimeframeDates(timeframe);
              if (hoveredSegment === "return") {
                onNavigateToPage?.("return-reservation", { tab: "return", ...dates });
              } else {
                onNavigateToPage?.("issue-reservation", dates);
              }
            }}
          >
            <span className="text-base font-extrabold tracking-tight text-slate-900 tabular-nums xl:text-lg">
              {hoveredSegment === "return"
                ? returnCount.toLocaleString()
                : hoveredSegment === "issue"
                  ? issueCount.toLocaleString()
                  : total.toLocaleString()}
            </span>
            <span className="text-[9px] font-bold text-slate-900 dark:text-white xl:text-[10px]">
              {hoveredSegment === "return"
                ? "Return"
                : hoveredSegment === "issue"
                  ? "Issue"
                  : "Total Ops"}
            </span>
          </div>
        </div>

        {/* Legend & Breakdown Cards */}
        <div className="flex w-full max-w-md flex-col gap-1.5">
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              const dates = getTimeframeDates(timeframe);
              onNavigateToPage?.("issue-reservation", dates);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                const dates = getTimeframeDates(timeframe);
                onNavigateToPage?.("issue-reservation", dates);
              }
            }}
            className={cn(
              "group flex h-9 items-center justify-between gap-2.5 rounded-xl border px-3 py-1.5 transition-all cursor-pointer xl:h-10",
              hoveredSegment === "issue"
                ? "border-amber-400 bg-amber-50/90 shadow-2xs"
                : "border-slate-100 bg-slate-50/70 hover:bg-amber-50/50 hover:border-amber-200",
            )}
            onMouseEnter={() => setHoveredSegment("issue")}
            onMouseLeave={() => setHoveredSegment(null)}
            title="Click to open Issue Against Reservation"
          >
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-orange-500 shadow-2xs shrink-0" />
              <div>
                <p className="text-[11px] font-bold text-slate-900 transition-colors group-hover:text-blue-600 group-hover:underline xl:text-xs">
                  Issue Against Reservation
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-orange-600 tabular-nums xl:text-xs">
              {issueCount.toLocaleString()}
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              const dates = getTimeframeDates(timeframe);
              onNavigateToPage?.("return-reservation", { tab: "return", ...dates });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                const dates = getTimeframeDates(timeframe);
                onNavigateToPage?.("return-reservation", { tab: "return", ...dates });
              }
            }}
            className={cn(
              "group flex h-9 items-center justify-between gap-2.5 rounded-xl border px-3 py-1.5 transition-all cursor-pointer xl:h-10",
              hoveredSegment === "return"
                ? "border-blue-400 bg-blue-50/90 shadow-2xs"
                : "border-slate-100 bg-slate-50/70 hover:bg-blue-50/50 hover:border-blue-200",
            )}
            onMouseEnter={() => setHoveredSegment("return")}
            onMouseLeave={() => setHoveredSegment(null)}
            title="Click to open Return Against Reservation"
          >
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-blue-500 shadow-2xs shrink-0" />
              <div>
                <p className="text-[11px] font-bold text-slate-900 transition-colors group-hover:text-blue-600 group-hover:underline xl:text-xs">
                  Return Against Reservation
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-blue-700 tabular-nums xl:text-xs">
              {returnCount.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StorageCapacityDonutChart({
  occupiedCount = 0,
  emptyCount = 0,
  className,
}) {
  return null;
}

/**
 * 2. Inbound Goods Receipt Receiving Velocity Trend Chart (Bar Chart)
 */
export function GoodsReceiptTrendChart({ goodsReceipts = [], onNavigateToPage, className }) {
  const [activePoint, setActivePoint] = useState(null);
  const [timeframe, setTimeframe] = useState("day"); // "day" | "week" | "month" | "year"

  const chartConfig = useMemo(() => {
    const safeReceipts = Array.isArray(goodsReceipts) ? goodsReceipts : [];
    const getGrDay = (r) => isoDay(r?.posting_date || r?.document_date || r?.created_at || r?.date);

    const now = new Date();
    const nowYear = now.getFullYear();
    const nowMonth = String(now.getMonth() + 1).padStart(2, "0");

    if (timeframe === "week") {
      const monthName = now.toLocaleString("en-US", { month: "short" });
      const lastDayOfMonth = new Date(nowYear, now.getMonth() + 1, 0).getDate();
      const labels = ["Week 1", "Week 2", "Week 3", "Week 4"];

      const buckets = [
        {
          label: "Week 1",
          subtitle: `Week 1 (${monthName})`,
          fromDate: `${nowYear}-${nowMonth}-01`,
          toDate: `${nowYear}-${nowMonth}-07`,
        },
        {
          label: "Week 2",
          subtitle: `Week 2 (${monthName})`,
          fromDate: `${nowYear}-${nowMonth}-08`,
          toDate: `${nowYear}-${nowMonth}-14`,
        },
        {
          label: "Week 3",
          subtitle: `Week 3 (${monthName})`,
          fromDate: `${nowYear}-${nowMonth}-15`,
          toDate: `${nowYear}-${nowMonth}-21`,
        },
        {
          label: "Week 4",
          subtitle: `Week 4 (${monthName})`,
          fromDate: `${nowYear}-${nowMonth}-22`,
          toDate: `${nowYear}-${nowMonth}-${String(lastDayOfMonth).padStart(2, "0")}`,
        },
      ];

      const data = buckets.map((bucket) => {
        const matching = safeReceipts.filter((r) => {
          const day = getGrDay(r);
          return day && day >= bucket.fromDate && day <= bucket.toDate;
        });
        return {
          ...bucket,
          value: matching.length,
          receipts: matching,
        };
      });

      return {
        labels,
        data,
        titleSubtitle: `Good Receipt Trend (${monthName} ${nowYear})`,
      };
    }

    if (timeframe === "month") {
      const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const data = labels.map((label, idx) => {
        const monthNum = String(idx + 1).padStart(2, "0");
        const lastDay = new Date(nowYear, idx + 1, 0).getDate();
        const fromDate = `${nowYear}-${monthNum}-01`;
        const toDate = `${nowYear}-${monthNum}-${String(lastDay).padStart(2, "0")}`;
        const matching = safeReceipts.filter((r) => {
          const day = getGrDay(r);
          return day && day >= fromDate && day <= toDate;
        });
        return {
          label,
          value: matching.length,
          subtitle: `${label} ${nowYear}`,
          receipts: matching,
          fromDate,
          toDate,
        };
      });

      return {
        labels,
        data,
        titleSubtitle: `Good Receipt Trend (${nowYear})`,
      };
    }

    if (timeframe === "year") {
      const labels = [
        String(nowYear - 3),
        String(nowYear - 2),
        String(nowYear - 1),
        String(nowYear),
      ];
      const data = labels.map((yearStr) => {
        const fromDate = `${yearStr}-01-01`;
        const toDate = `${yearStr}-12-31`;
        const matching = safeReceipts.filter((r) => {
          const day = getGrDay(r);
          return day && day >= fromDate && day <= toDate;
        });
        return {
          label: yearStr,
          value: matching.length,
          subtitle: `Year: ${yearStr}`,
          receipts: matching,
          fromDate,
          toDate,
        };
      });

      return {
        labels,
        data,
        titleSubtitle: "Good Receipt Trend",
      };
    }

    // Default: Day (Current Week: Monday through Sunday)
    const currentDay = now.getDay();
    const distanceToMonday = (currentDay + 6) % 7;
    const monday = new Date(nowYear, now.getMonth(), now.getDate() - distanceToMonday);

    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const data = labels.map((label, idx) => {
      const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      const dateStr = dayDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const dayIso = isoDay(dayDate);
      const matching = safeReceipts.filter((r) => {
        const day = getGrDay(r);
        return day === dayIso;
      });
      return {
        label,
        value: matching.length,
        subtitle: `${label} (${dateStr})`,
        receipts: matching,
        fromDate: dayIso,
        toDate: dayIso,
      };
    });

    return {
      labels,
      data,
      titleSubtitle: "Good Receipt Trend (This Week)",
    };
  }, [timeframe, goodsReceipts]);

  const { labels, data: trendData, titleSubtitle } = chartConfig;

  // Dynamic Y-Axis scale calculation
  const { yMax, ticks } = useMemo(() => {
    const rawMax = Math.max(...trendData.map((d) => Number(d.value) || 0), 0);
    if (rawMax <= 5) {
      return { yMax: 5, ticks: [5, 4, 3, 2, 1, 0] };
    }

    const possibleSteps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2500, 5000, 10000];
    const roughStep = rawMax / 5;
    const step = possibleSteps.find((s) => s >= roughStep) || 10000;
    const count = Math.max(Math.ceil(rawMax / step), 3);
    const calculatedMax = count * step;
    const tickList = [];
    for (let i = count; i >= 0; i--) {
      tickList.push(i * step);
    }
    return { yMax: calculatedMax, ticks: tickList };
  }, [trendData]);

  return (
    <div
      className={cn(
        "flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs transition-all hover:shadow-md xl:p-3.5",
        className,
      )}
    >
      {/* Header section with icon, title, subtitle and pill select dropdown */}
      <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
        <div className="flex items-center gap-2">
          <div className="flex size-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 xl:size-7">
            <BarChart3 className="size-3.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-snug text-slate-900 xl:text-[15px]">
              {titleSubtitle || "Good Receipt Trend"}
            </h3>
          </div>
        </div>

        {/* Clean Dropdown with V Down Arrow (Day, Week, Month) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 rounded-lg border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 hover:border-slate-300"
            >
              <span>{timeframe === "day" ? "Day" : timeframe === "week" ? "Week" : "Month"}</span>
              <ChevronDown className="size-3.5 text-slate-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-28 p-1">
            <DropdownMenuItem
              className={cn(
                "cursor-pointer text-xs font-medium",
                timeframe === "day" && "bg-blue-50 font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              )}
              onClick={() => {
                setTimeframe("day");
                setActivePoint(null);
              }}
            >
              Day
            </DropdownMenuItem>
            <DropdownMenuItem
              className={cn(
                "cursor-pointer text-xs font-medium",
                timeframe === "week" && "bg-blue-50 font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              )}
              onClick={() => {
                setTimeframe("week");
                setActivePoint(null);
              }}
            >
              Week
            </DropdownMenuItem>
            <DropdownMenuItem
              className={cn(
                "cursor-pointer text-xs font-medium",
                timeframe === "month" && "bg-blue-50 font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400",
              )}
              onClick={() => {
                setTimeframe("month");
                setActivePoint(null);
              }}
            >
              Month
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* SVG Bar Chart with Y-Axis scale, grid lines & X-Axis labels */}
      <div className="relative flex min-h-0 flex-1">
        <svg
          viewBox="0 0 640 240"
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
            <linearGradient id="barGradientHover" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
          </defs>

          {/* Dynamic Y-Axis Ticks and Horizontal Grid lines */}
          {ticks.map((v) => {
            const tickY = 200 - (v / yMax) * 175;
            const isBaseline = v === 0;
            return (
              <g key={v}>
                <text
                  x="20"
                  y={tickY + 3.5}
                  textAnchor="end"
                  fill="#0f172a"
                  fontSize="9.5"
                  fontWeight="600"
                  className="select-none tabular-nums font-mono text-[9px] font-bold fill-slate-900 dark:fill-slate-100"
                >
                  {v}
                </text>
                <line
                  x1="36"
                  y1={tickY}
                  x2="628"
                  y2={tickY}
                  stroke={isBaseline ? "#e2e8f0" : "#f1f5f9"}
                  strokeWidth={isBaseline ? 1 : 1}
                  strokeDasharray={isBaseline ? undefined : "3 3"}
                />
              </g>
            );
          })}

          {/* Vertical Bars and Values */}
          {trendData.map((d, idx) => {
            const numBars = trendData.length;
            const chartLeft = 36;
            const chartRight = 628;
            const chartWidth = chartRight - chartLeft;
            const barContainerWidth = chartWidth / numBars;
            const barWidth = Math.max(barContainerWidth * 0.84, 16);
            const barCenterX = chartLeft + idx * barContainerWidth + barContainerWidth / 2;
            const x = barCenterX - barWidth / 2;
            const baselineY = 200;
            const maxBarHeight = 175;
            const isZero = d.value === 0;
            const barHeight = isZero ? 4 : Math.max((d.value / yMax) * maxBarHeight, 10);
            const y = baselineY - barHeight;
            const isHovered = activePoint === idx;

            const valueY = isZero ? baselineY - 6 : y - 5;
            const valueColor = "#0f172a";
            const valueFontSize = numBars > 20 ? "10" : numBars > 10 ? "11" : "12";
            const valueFontWeight = "700";
            const xAxisFontSize = numBars > 20 ? "9" : numBars > 10 ? "10" : "10.5";
            const cornerRadius = isZero ? 1 : Math.min(barWidth / 10, 3);

            return (
              <g
                key={idx}
                className="group focus:outline-none"
                onMouseEnter={() => setActivePoint(idx)}
                onMouseLeave={() => setActivePoint(null)}
              >
                {/* Full-height invisible hover capture zone (for tooltip triggering only) */}
                <rect
                  x={chartLeft + idx * barContainerWidth}
                  y="0"
                  width={barContainerWidth}
                  height={240}
                  fill="#000000"
                  fillOpacity="0.0001"
                  className="pointer-events-auto"
                />

                {/* Value Label above bar */}
                <text
                  x={barCenterX}
                  y={valueY}
                  textAnchor="middle"
                  fill={valueColor}
                  fontSize={valueFontSize}
                  fontWeight={valueFontWeight}
                  className="pointer-events-none font-mono text-[11px] font-bold tabular-nums select-none fill-slate-900 dark:fill-slate-100 group-hover:fill-blue-600"
                >
                  {d.value}
                </text>

                {/* Bar — Only clicking directly on the bar redirects */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={cornerRadius}
                  ry={cornerRadius}
                  fill={isHovered ? "url(#barGradientHover)" : "url(#barGradient)"}
                  role="button"
                  tabIndex={0}
                  aria-label={`Goods receipts for ${d.label}: ${d.value} units`}
                  className="cursor-pointer transition-all duration-200 hover:brightness-110 focus:outline-none"
                  style={{ pointerEvents: "all" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigateToPage?.("goods-receipts", { fromDate: d.fromDate, toDate: d.toDate });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      onNavigateToPage?.("goods-receipts", { fromDate: d.fromDate, toDate: d.toDate });
                    }
                  }}
                />

                {/* X-Axis Label */}
                <text
                  x={barCenterX}
                  y={224}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize={xAxisFontSize}
                  fontWeight="600"
                  className={cn(
                    "pointer-events-none select-none font-bold text-[10px] fill-slate-900 dark:fill-slate-100 transition-colors",
                    isHovered && "fill-blue-600 dark:fill-blue-400"
                  )}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip — informational count display */}
        {activePoint !== null && trendData[activePoint] ? (() => {
          const current = trendData[activePoint];
          const count = Number(current.value) || 0;
          const percentX = (36 / 640) * 100 + ((activePoint + 0.5) / trendData.length) * ((628 - 36) / 640) * 100;
          
          const barTopY = 200 - (count === 0 ? 4 : Math.max((count / yMax) * 175, 10));
          const isHighBar = barTopY < 65;
          const topPercent = Math.max(6, (barTopY / 240) * 100 - 3);

          return (
            <div
              className={cn(
                "pointer-events-none absolute z-30 whitespace-nowrap rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-md transition-transform -translate-x-1/2",
                isHighBar ? "top-2" : "-translate-y-full"
              )}
              style={{
                left: `${percentX}%`,
                ...(isHighBar ? {} : { top: `${topPercent}%` }),
              }}
            >
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-blue-400">{current.label}:</span>
                <span className="tabular-nums font-bold text-white">
                  {count} {count === 1 ? "GR Unit" : "GR Units"}
                </span>
              </div>

              {/* Pointer arrow */}
              {!isHighBar ? (
                <span className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
              ) : null}
            </div>
          );
        })() : null}
      </div>
    </div>
  );
}

function quantInActiveWarehouse(quant, activeWarehouseCode) {
  const active = String(activeWarehouseCode || "").trim().toUpperCase();
  if (!active) return false;
  return String(quant?.warehouse_code || "").trim().toUpperCase() === active;
}

function stockByMaterialForWarehouse(inventoryQuants, activeWarehouseCode) {
  const stockMap = new Map();
  const warehouseMap = new Map();
  const rows = Array.isArray(inventoryQuants) ? inventoryQuants : [];

  rows.forEach((quant) => {
    if (!quantInActiveWarehouse(quant, activeWarehouseCode)) return;
    const code = String(quant.material_code || "").trim().toUpperCase();
    if (!code) return;
    stockMap.set(code, (stockMap.get(code) || 0) + Number(quant.available_qty || 0));
    if (!warehouseMap.has(code)) {
      warehouseMap.set(code, String(quant.warehouse_code || "").trim().toUpperCase());
    }
  });

  return { stockMap, warehouseMap };
}

function materialCodeOf(material) {
  return String(material?.material_code || material?.code || "").trim().toUpperCase();
}

function asMaterialList(materials) {
  if (Array.isArray(materials)) return materials;
  if (Array.isArray(materials?.items)) return materials.items;
  return [];
}

function binMaterialCodes(occupiedBinSummaries, activeWarehouseCode) {
  const active = String(activeWarehouseCode || "").trim().toUpperCase();
  const codes = new Set();
  const rows = Array.isArray(occupiedBinSummaries) ? occupiedBinSummaries : [];

  rows.forEach((bin) => {
    const warehouse = String(bin.warehouseCode || bin.warehouse_code || "").trim().toUpperCase();
    if (active && warehouse && warehouse !== active) return;
    const materials = Array.isArray(bin.materialsList) ? bin.materialsList : [];
    materials.forEach((code) => {
      const normalized = String(code || "").trim().toUpperCase();
      if (normalized) codes.add(normalized);
    });
  });

  return codes;
}

/**
 * Compare the material master list with bin stock of the selected warehouse.
 * Example: 60 on the list, 10 in this WH bins → 50 Out of Stock.
 */
function classifyWarehouseMaterials(materials, inventoryQuants, occupiedBinSummaries, activeWarehouseCode) {
  const { stockMap, warehouseMap } = stockByMaterialForWarehouse(
    inventoryQuants,
    activeWarehouseCode,
  );
  const inBinCodes = binMaterialCodes(occupiedBinSummaries, activeWarehouseCode);
  stockMap.forEach((qty, code) => {
    if (Number(qty) > 0) inBinCodes.add(code);
  });

  const matList = asMaterialList(materials);
  const materialByCode = new Map();
  matList.forEach((material) => {
    const code = materialCodeOf(material);
    if (code && !materialByCode.has(code)) materialByCode.set(code, material);
  });

  const rows = [];
  materialByCode.forEach((mat, code) => {
    const qtyInBins = Number(stockMap.get(code) || 0);
    const inBins = inBinCodes.has(code) || qtyInBins > 0;
    const hasReorder = mat?.reorder_level != null && mat.reorder_level !== "";
    const reorder = hasReorder ? Number(mat.reorder_level) : null;

    let status = "Out of Stock";
    if (inBins && qtyInBins > 0 && hasReorder && qtyInBins <= reorder) {
      status = "Low Stock";
    } else if (inBins && qtyInBins > 0) {
      status = "Sufficient Stock";
    }

    rows.push({
      code,
      name: mat?.material_name || mat?.name || code,
      warehouse: warehouseMap.get(code) || String(activeWarehouseCode || "").trim().toUpperCase() || "—",
      qty: qtyInBins,
      uom: mat?.base_uom || "PCS",
      minStock: hasReorder ? Math.max(1, Math.round(reorder * 0.4)) : 0,
      reorderLevel: reorder ?? 0,
      status,
    });
  });

  return rows;
}

/**
 * 3. Stock Status Overview Donut Chart (Matching User UI Design)
 * Counts only the selected user warehouse, including materials reduced to zero.
 */
export function StockStatusOverviewChart({
  materials = [],
  inventoryQuants = [],
  occupiedBinSummaries = [],
  activeWarehouseCode = "",
  selectedStatusFilter = "all",
  onSelectStatusFilter,
  onNavigateToPage,
  className,
}) {
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const stats = useMemo(() => {
    const classified = classifyWarehouseMaterials(
      materials,
      inventoryQuants,
      occupiedBinSummaries,
      activeWarehouseCode,
    );
    const total = classified.length;

    if (total === 0) {
      return {
        total: 0,
        normal: { count: 0, pct: 0 },
        low: { count: 0, pct: 0 },
        outOfStock: { count: 0, pct: 0 },
      };
    }

    let normalCount = 0;
    let lowCount = 0;
    let outOfStockCount = 0;

    classified.forEach((row) => {
      if (row.status === "Out of Stock") outOfStockCount++;
      else if (row.status === "Low Stock") lowCount++;
      else normalCount++;
    });

    const normalPct = Number(((normalCount / total) * 100).toFixed(1));
    const lowPct = Number(((lowCount / total) * 100).toFixed(1));
    const outOfStockPct = Number(((outOfStockCount / total) * 100).toFixed(1));

    return {
      total,
      normal: { count: normalCount, pct: normalPct },
      low: { count: lowCount, pct: lowPct },
      outOfStock: { count: outOfStockCount, pct: outOfStockPct },
    };
  }, [inventoryQuants, occupiedBinSummaries, activeWarehouseCode, materials]);

  // Donut SVG parameters
  const totalThreshold = stats.low.count + stats.outOfStock.count;
  const radius = 68;
  const circumference = 2 * Math.PI * radius; // ~402.12

  const lowPct = totalThreshold > 0 ? (stats.low.count / totalThreshold) : 0;
  const outPct = totalThreshold > 0 ? (stats.outOfStock.count / totalThreshold) : 0;

  const lowArc = lowPct * circumference;
  const outArc = outPct * circumference;

  const lowOffset = 0;
  const outOffset = -lowArc;

  const centerCount =
    hoveredSegment === "low" || selectedStatusFilter === "Low Stock"
      ? stats.low.count
      : hoveredSegment === "out" || selectedStatusFilter === "Out of Stock"
        ? stats.outOfStock.count
        : totalThreshold;
  const centerLabel =
    hoveredSegment === "low" || selectedStatusFilter === "Low Stock"
      ? "Low Stock"
      : hoveredSegment === "out" || selectedStatusFilter === "Out of Stock"
        ? "Out of Stock"
        : "Need Attention";

  const handleSelectFilter = (filterType) => {
    onSelectStatusFilter?.(filterType);
    if (filterType === "Low Stock" || filterType === "Out of Stock") {
      setTimeout(() => {
        const tableElem = document.getElementById("materials-attention-table");
        if (tableElem) {
          tableElem.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 50);
    }
  };

  return (
    <div
      className={cn(
        "flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs transition-all hover:shadow-md xl:p-3.5",
        className,
      )}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-1.5">
        <div className="flex items-center gap-2">
          <div className="flex size-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 xl:size-7">
            <Boxes className="size-3.5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 xl:text-[15px]">
            Material at Threshold
          </h3>
        </div>
        <button
          type="button"
          onClick={() => {
            const targetTab =
              selectedStatusFilter === "Out of Stock"
                ? "OUT"
                : selectedStatusFilter === "Low Stock"
                  ? "LOW"
                  : "ALL";
            onNavigateToPage?.("material-master", { tab: targetTab });
          }}
          className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
        >
          Material Master &rarr;
        </button>
      </div>

      {/* Main Content: Donut + Legend List */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-1 lg:flex-row lg:gap-4 xl:gap-6">
        {/* Left: Donut Chart with Center Total */}
        <div className="relative flex size-28 shrink-0 items-center justify-center xl:size-32 2xl:size-40">
          <svg className="size-full -rotate-90" viewBox="0 0 160 160">
            {/* Background Track */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth="20"
            />
            {/* Low Stock Arc (Orange) */}
            {stats.low.count > 0 && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#f97316"
                strokeWidth={hoveredSegment === "low" || selectedStatusFilter === "Low Stock" ? 24 : 20}
                strokeDasharray={`${lowArc} ${circumference}`}
                strokeDashoffset={lowOffset}
                className="cursor-pointer transition-all duration-300 hover:opacity-80"
                onMouseEnter={() => setHoveredSegment("low")}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleSelectFilter(selectedStatusFilter === "Low Stock" ? "all" : "Low Stock")}
              />
            )}
            {/* Out of Stock Arc (Red) */}
            {stats.outOfStock.count > 0 && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#ef4444"
                strokeWidth={hoveredSegment === "out" || selectedStatusFilter === "Out of Stock" ? 24 : 20}
                strokeDasharray={`${outArc} ${circumference}`}
                strokeDashoffset={outOffset}
                className="cursor-pointer transition-all duration-300 hover:opacity-80"
                onMouseEnter={() => setHoveredSegment("out")}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleSelectFilter(selectedStatusFilter === "Out of Stock" ? "all" : "Out of Stock")}
              />
            )}
          </svg>

          {/* Donut Center Counter */}
          <div
            className="pointer-events-none absolute flex flex-col items-center justify-center text-center cursor-pointer"
            onClick={() => handleSelectFilter("all")}
          >
            <span className="text-base font-extrabold leading-none tracking-tight text-slate-900 xl:text-lg">
              {centerCount.toLocaleString()}
            </span>
            <span className="mt-0.5 text-[9px] font-bold text-slate-900 dark:text-white xl:text-[10px]">
              {centerLabel}
            </span>
          </div>
        </div>

        {/* Legend & Breakdown Cards */}
        <div className="flex w-full max-w-md flex-col gap-1.5">
          {/* Low Stock */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleSelectFilter(selectedStatusFilter === "Low Stock" ? "all" : "Low Stock")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleSelectFilter(selectedStatusFilter === "Low Stock" ? "all" : "Low Stock");
              }
            }}
            className={cn(
              "flex h-9 items-center justify-between gap-2.5 rounded-xl border px-3 py-1.5 transition-all cursor-pointer xl:h-10",
              selectedStatusFilter === "Low Stock"
                ? "border-orange-500 bg-orange-50/90 shadow-2xs ring-2 ring-orange-400/30"
                : hoveredSegment === "low"
                  ? "border-amber-400 bg-amber-50/90 shadow-2xs"
                  : "border-slate-100 bg-slate-50/70 hover:bg-amber-50/50 hover:border-amber-200",
            )}
            onMouseEnter={() => setHoveredSegment("low")}
            onMouseLeave={() => setHoveredSegment(null)}
            title="Click to filter list below by Low Stock"
          >
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-orange-500 shadow-2xs shrink-0" />
              <div>
                <p className="text-[11px] font-bold text-slate-900 xl:text-xs">
                  Low Stock {selectedStatusFilter === "Low Stock" ? "✓" : ""}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-orange-600 tabular-nums xl:text-xs">
              {stats.low.count.toLocaleString()}
            </span>
          </div>

          {/* Out of Stock */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleSelectFilter(selectedStatusFilter === "Out of Stock" ? "all" : "Out of Stock")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleSelectFilter(selectedStatusFilter === "Out of Stock" ? "all" : "Out of Stock");
              }
            }}
            className={cn(
              "flex h-9 items-center justify-between gap-2.5 rounded-xl border px-3 py-1.5 transition-all cursor-pointer xl:h-10",
              selectedStatusFilter === "Out of Stock"
                ? "border-rose-500 bg-rose-50/90 shadow-2xs ring-2 ring-rose-400/30"
                : hoveredSegment === "out"
                  ? "border-rose-400 bg-rose-50/90 shadow-2xs"
                  : "border-slate-100 bg-slate-50/70 hover:bg-rose-50/50 hover:border-rose-200",
            )}
            onMouseEnter={() => setHoveredSegment("out")}
            onMouseLeave={() => setHoveredSegment(null)}
            title="Click to filter list below by Out of Stock"
          >
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-rose-500 shadow-2xs shrink-0" />
              <div>
                <p className="text-[11px] font-bold text-slate-900 xl:text-xs">
                  Out of Stock {selectedStatusFilter === "Out of Stock" ? "✓" : ""}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-rose-600 tabular-nums xl:text-xs">
              {stats.outOfStock.count.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Alias for backward compatibility
export const TopMaterialsStockChart = StockStatusOverviewChart;

/**
 * 3B. Materials Requiring Attention Table Component (Matching Screenshot)
 */
export function MaterialsRequiringAttentionTable({
  materials = [],
  inventoryQuants = [],
  occupiedBinSummaries = [],
  activeWarehouseCode = "",
  statusFilter = "all",
  onStatusFilterChange,
  onNavigateToPage,
  className,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const pageSize = 5;

  const classified = useMemo(() => {
    return classifyWarehouseMaterials(
      materials,
      inventoryQuants,
      occupiedBinSummaries,
      activeWarehouseCode,
    );
  }, [materials, inventoryQuants, occupiedBinSummaries, activeWarehouseCode]);

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    classified.forEach((item) => {
      if (item.status === "Low Stock") low++;
      else if (item.status === "Out of Stock") out++;
    });
    return {
      all: low + out,
      low,
      out,
      total: classified.length,
    };
  }, [classified]);

  const rows = useMemo(() => {
    if (classified.length === 0) return [];

    let filtered = classified;

    if (statusFilter === "Low Stock") {
      filtered = classified.filter((item) => item.status === "Low Stock");
    } else if (statusFilter === "Out of Stock") {
      filtered = classified.filter((item) => item.status === "Out of Stock");
    } else if (!showAll) {
      filtered = classified.filter(
        (item) => item.status === "Low Stock" || item.status === "Out of Stock",
      );
    }

    return filtered.sort((a, b) => a.qty - b.qty);
  }, [classified, statusFilter, showAll]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, showAll]);

  return (
    <div
      id="materials-attention-table"
      className={cn(
        "flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:shadow-md xl:p-6",
        className,
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 xl:pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
            {statusFilter === "Low Stock"
              ? "LOW STOCK MATERIALS"
              : statusFilter === "Out of Stock"
                ? "OUT OF STOCK MATERIALS"
                : "MATERIALS REQUIRING ATTENTION"}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onStatusFilterChange?.("all")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-bold transition-all cursor-pointer",
                statusFilter === "all" || !statusFilter
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              )}
            >
              ALL ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange?.(statusFilter === "Low Stock" ? "all" : "Low Stock")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-bold transition-all cursor-pointer",
                statusFilter === "Low Stock"
                  ? "bg-orange-600 text-white shadow-2xs"
                  : "bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200",
              )}
            >
              Low Stock ({counts.low})
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange?.(statusFilter === "Out of Stock" ? "all" : "Out of Stock")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-bold transition-all cursor-pointer",
                statusFilter === "Out of Stock"
                  ? "bg-rose-600 text-white shadow-2xs"
                  : "bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200",
              )}
            >
              Out of Stock ({counts.out})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const targetTab =
                statusFilter === "Out of Stock"
                  ? "OUT"
                  : statusFilter === "Low Stock"
                    ? "LOW"
                    : "ALL";
              onNavigateToPage?.("material-master", { tab: targetTab });
            }}
            className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
          >
            Go to Material Master &rarr;
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAll((prev) => !prev);
              onStatusFilterChange?.("all");
              setCurrentPage(1);
            }}
            className="text-xs font-bold text-slate-900 hover:text-black dark:text-white dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            {showAll ? "Show Attention Only" : "View all warehouse stock"}
          </button>
        </div>
      </div>

      {/* Table — paginated, no inner scroller */}
      <div className="my-2 overflow-x-auto rounded-lg border border-slate-200/80">
        <table className="w-full text-left text-sm text-slate-800">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/90 dark:bg-slate-850 dark:border-slate-800">
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">Material Code</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">Material Description</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">Warehouse</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">Available Qty</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">UOM</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">Min. Stock</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">Reorder Value</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-black dark:text-white">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                  No materials requiring attention.
                </td>
              </tr>
            ) : (
              paginatedRows.map((row) => {
                const isOutOfStock = row.status === "Out of Stock";
                const isLowStock = row.status === "Low Stock";
                const isQtyAlert = row.qty === 0 || row.qty <= row.minStock;
                const targetTab = isOutOfStock ? "OUT" : isLowStock ? "LOW" : "ALL";

                return (
                  <tr
                    key={row.code}
                    onClick={() => onNavigateToPage?.("material-master", { tab: targetTab })}
                    className="cursor-pointer transition-colors hover:bg-blue-50/70"
                    title={
                      isOutOfStock
                        ? `Click to view Out of Stock materials in Material Master`
                        : isLowStock
                          ? `Click to view Low Stock materials in Material Master`
                          : `Click to view in Material Master`
                    }
                  >
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {row.code}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {row.name}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {row.warehouse}
                    </td>
                    <td className={cn("px-5 py-3.5 text-sm font-medium tabular-nums", isQtyAlert ? "text-rose-600 font-semibold" : "text-slate-800 dark:text-slate-100")}>
                      {typeof row.qty === "number" ? row.qty.toLocaleString() : row.qty}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {row.uom}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {row.minStock}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {row.reorderLevel}
                    </td>
                    <td className="px-5 py-3.5">
                      {isOutOfStock ? (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("material-master", { tab: "OUT" });
                          }}
                          className="inline-flex items-center rounded-md bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 border border-rose-100 cursor-pointer hover:bg-rose-100 transition-colors"
                          title="Click to view Out of Stock materials in Material Master"
                        >
                          Out of Stock
                        </span>
                      ) : isLowStock ? (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("material-master", { tab: "LOW" });
                          }}
                          className="inline-flex items-center rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 border border-amber-100 cursor-pointer hover:bg-amber-100 transition-colors"
                          title="Click to view Low Stock materials in Material Master"
                        >
                          Low Stock
                        </span>
                      ) : (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("material-master", { tab: "SUFFICIENT" });
                          }}
                          className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-100 cursor-pointer hover:bg-emerald-100 transition-colors"
                          title="Click to view Sufficient Stock materials in Material Master"
                        >
                          Sufficient Stock
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500">
        <div>
          Showing {rows.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}–
          {Math.min(currentPage * pageSize, rows.length)} of {rows.length} materials
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="flex size-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronLeft className="size-3.5" />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).slice(0, 5).map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => setCurrentPage(page)}
              className={cn(
                "flex size-7 items-center justify-center rounded border text-xs font-semibold transition-all",
                currentPage === page
                  ? "border-blue-600 bg-blue-50 text-blue-600 font-bold"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50",
              )}
            >
              {page}
            </button>
          ))}

          {totalPages > 5 && (
            <>
              <span className="px-1 text-slate-400">...</span>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                className={cn(
                  "flex size-7 items-center justify-center rounded border text-xs font-semibold transition-all",
                  currentPage === totalPages
                    ? "border-blue-600 bg-blue-50 text-blue-600 font-bold"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50",
                )}
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="flex size-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function recordDay(row) {
  return isoDay(
    row?.posting_date || row?.document_date || row?.completed_at || row?.created_at,
  );
}

function countPutawayInDateRange(tasks, goodsReceipts = [], fromDate, toDate) {
  const goodsReceiptLookup = new Map();
  (Array.isArray(goodsReceipts) ? goodsReceipts : []).forEach((document) => {
    if (document?.id) goodsReceiptLookup.set(document.id, document);
    if (document?.document_no) goodsReceiptLookup.set(document.document_no, document);
  });

  const grouped = new Map();
  (Array.isArray(tasks) ? tasks : []).forEach((task) => {
    const key = task.document_id || task.document_no || task.task_no || task.id;
    if (!key) return;
    const receipt =
      (task.document_id ? goodsReceiptLookup.get(task.document_id) : null) ??
      (task.document_no ? goodsReceiptLookup.get(task.document_no) : null) ??
      null;
    const dateVal =
      receipt?.posting_date ||
      receipt?.document_date ||
      receipt?.created_at ||
      task?.posting_date ||
      task?.document_date ||
      task?.completed_at ||
      task?.created_at;
    const day = isoDay(dateVal);
    if (day) {
      if (fromDate && day < fromDate) return;
      if (toDate && day > toDate) return;
    }
    grouped.set(key, task);
  });
  return grouped.size;
}

function countInDateRange(rows, fromDate, toDate) {
  return (Array.isArray(rows) ? rows : []).filter((row) => {
    const day = recordDay(row);
    if (!day) return false;
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  }).length;
}

function defaultFromDate() {
  return isoDay(new Date());
}

function defaultToDate() {
  return isoDay(new Date());
}

const MOVEMENT_COUNT_SERIES = [
  { key: "putaway", label: "Putaway Task", color: "#3b82f6", pageKey: "putaway" },
  { key: "bin", label: "Bin-to-Bin Transfer", color: "#10b981", pageKey: "bin-transfer" },
  { key: "sl", label: "SL-to-SL Transfer", color: "#06b6d4", pageKey: "storage-location-transfer" },
  { key: "wh", label: "WH-to-WH Transfer", color: "#f97316", pageKey: "warehouse-transfer" },
  { key: "plant", label: "Plant-to-Plant Transfer", color: "#8b5cf6", pageKey: "plant-transfer" },
];

function buildAxisTicks(maxValue) {
  const max = Math.max(4, Math.ceil(Number(maxValue) || 0));
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * 4;
  return Array.from({ length: 5 }, (_, index) => top - step * index);
}

/**
 * Date-filtered vertical bar graph for putaway and transfer documents.
 */
export function MovementCountChart({
  putawayTasks = [],
  goodsReceipts = [],
  binTransfers = [],
  slTransfers = [],
  whTransfers = [],
  plantTransfers = [],
  onNavigateToPage,
  className,
}) {
  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);
  const [hoveredKey, setHoveredKey] = useState(null);

  const rows = useMemo(() => {
    const counts = {
      putaway: countPutawayInDateRange(putawayTasks, goodsReceipts, fromDate, toDate),
      bin: countInDateRange(binTransfers, fromDate, toDate),
      sl: countInDateRange(slTransfers, fromDate, toDate),
      wh: countInDateRange(whTransfers, fromDate, toDate),
      plant: countInDateRange(plantTransfers, fromDate, toDate),
    };
    const maxCount = Math.max(0, ...Object.values(counts));
    const ticks = buildAxisTicks(maxCount);
    const axisMax = ticks[0] || 1;
    return {
      ticks,
      axisMax,
      items: MOVEMENT_COUNT_SERIES.map((series) => ({
        ...series,
        count: counts[series.key],
        pct: (counts[series.key] / axisMax) * 100,
      })),
    };
  }, [binTransfers, fromDate, goodsReceipts, plantTransfers, putawayTasks, slTransfers, toDate, whTransfers]);

  return (
    <div
      className={cn(
        "flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-xs transition-all hover:shadow-md xl:p-3.5",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 pb-1.5">
        <div className="flex items-center gap-2">
          <div className="flex size-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 xl:size-7">
            <BarChart3 className="size-3.5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 xl:text-[15px]">Movement Count</h3>
        </div>
        <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-slate-700">
          <label className="flex items-center gap-1">
            From
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => setFromDate(event.target.value)}
              className="h-6 rounded-md border border-slate-200 bg-white px-1 text-[10px] font-medium text-slate-900 xl:h-7 xl:text-[11px]"
            />
          </label>
          <label className="flex items-center gap-1">
            To
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => setToDate(event.target.value)}
              className="h-6 rounded-md border border-slate-200 bg-white px-1 text-[10px] font-medium text-slate-900 xl:h-7 xl:text-[11px]"
            />
          </label>
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
        {rows.items.map((row) => (
          <button
            type="button"
            key={`legend-${row.key}`}
            onClick={() => onNavigateToPage?.(row.pageKey, { fromDate, toDate })}
            className="group flex cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 text-[10px] transition-colors hover:bg-slate-100 xl:text-[11px]"
            title={`Click to open ${row.label}`}
          >
            <span
              className="size-2 shrink-0 rounded-full transition-transform group-hover:scale-125"
              style={{ backgroundColor: row.color }}
            />
            <span className="font-bold text-slate-900 transition-colors group-hover:text-blue-600 group-hover:underline">
              {row.label}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-1.5 flex min-h-0 flex-1 gap-1.5">
        <div className="flex h-full w-4 flex-col justify-between pb-0.5 pt-4 text-right text-[9px] font-bold text-slate-900 dark:text-slate-100 xl:w-5 xl:text-[10px]">
          {rows.ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>

        <div className="relative min-h-0 flex-1 border-b border-l border-slate-200">
          <div className="absolute inset-0 flex flex-col justify-between py-0">
            {rows.ticks.map((tick) => (
              <div key={`grid-${tick}`} className="border-t border-slate-100" />
            ))}
          </div>

          <div className="relative flex h-full items-end justify-evenly gap-2 px-1 pb-0 pt-4 xl:gap-3 xl:px-2">
            {rows.items.map((row) => (
              <div
                key={row.key}
                role="button"
                tabIndex={0}
                className="group relative flex h-full w-12 cursor-pointer flex-col items-center justify-end focus:outline-hidden sm:w-14 xl:w-16"
                onMouseEnter={() => setHoveredKey(row.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => onNavigateToPage?.(row.pageKey, { fromDate, toDate })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onNavigateToPage?.(row.pageKey, { fromDate, toDate });
                  }
                }}
                title={`Click to open ${row.label}`}
              >
                {hoveredKey === row.key ? (
                  <div className="absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-md">
                    {row.label}: {row.count.toLocaleString()} · Open ↗
                  </div>
                ) : null}
                <span className="mb-0.5 font-mono text-[11px] font-bold tabular-nums text-slate-900 transition-colors group-hover:text-blue-600 xl:text-xs">
                  {row.count.toLocaleString()}
                </span>
                <div
                  className="w-full rounded-t-[3px] shadow-2xs transition-all duration-300 group-hover:scale-x-105 group-active:scale-95"
                  style={{
                    height: `${row.pct}%`,
                    minHeight: row.count > 0 ? "0.5rem" : 0,
                    backgroundColor: row.color,
                    opacity: hoveredKey && hoveredKey !== row.key ? 0.45 : 1,
                    filter: hoveredKey === row.key ? "brightness(1.1)" : "none",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 4. Operations Task Backlog Pipeline Chart (Status Bars)
 */
export function OperationsTaskBacklogChart({
  tasks = [],
  putawayTasksCount = 0,
  putawayProgress = null,
  transferProgress = null,
  slTransferProgress = null,
  whTransferProgress = null,
  pendingPrintItemsCount = 0,
  className,
}) {
  const taskCategories = useMemo(() => {
    const safeTasks = Array.isArray(tasks) ? tasks : [];

    const countByType = (...types) => {
      const wanted = new Set(types.map((type) => type.toUpperCase()));
      const filtered = safeTasks.filter((t) =>
        wanted.has((t?.task_type || "").toUpperCase()),
      );
      const open = filtered.filter((t) => (t?.status || "").toUpperCase() === "OPEN").length;
      const inProgress = filtered.filter((t) => ["IN_PROGRESS", "ACTIVE"].includes((t?.status || "").toUpperCase())).length;
      const done = filtered.filter((t) => ["COMPLETED", "DONE", "CLOSED"].includes((t?.status || "").toUpperCase())).length;
      return { open, inProgress, done };
    };

    // Prefer GR-document putaway stats (same as Putaway list tabs).
    const putawayStats =
      putawayProgress &&
      typeof putawayProgress.open === "number" &&
      typeof putawayProgress.done === "number"
        ? {
            open: putawayProgress.open,
            inProgress: putawayProgress.inProgress || 0,
            done: putawayProgress.done,
          }
        : countByType("PUTAWAY");
    if (
      !(putawayProgress && typeof putawayProgress.open === "number") &&
      putawayStats.open === 0 &&
      putawayTasksCount > 0
    ) {
      putawayStats.open = putawayTasksCount;
    }

    // Prefer BIN_TRANSFER documents (bin-to-bin list), not warehouse task rows.
    const transferStats =
      transferProgress &&
      typeof transferProgress.open === "number" &&
      typeof transferProgress.done === "number"
        ? {
            open: transferProgress.open,
            inProgress: transferProgress.inProgress || 0,
            done: transferProgress.done,
          }
        : countByType("TRANSFER", "BIN_TRANSFER", "BIN_TO_BIN_TRANSFER");

    const slStats =
      slTransferProgress && typeof slTransferProgress.open === "number"
        ? {
            open: slTransferProgress.open,
            inProgress: slTransferProgress.inProgress || 0,
            done: slTransferProgress.done || 0,
          }
        : { open: 0, inProgress: 0, done: 0 };

    const whStats =
      whTransferProgress && typeof whTransferProgress.open === "number"
        ? {
            open: whTransferProgress.open,
            inProgress: whTransferProgress.inProgress || 0,
            done: whTransferProgress.done || 0,
          }
        : { open: 0, inProgress: 0, done: 0 };

    const labelStats = countByType("LABEL");
    if (labelStats.open === 0 && pendingPrintItemsCount > 0) {
      labelStats.open = pendingPrintItemsCount;
    }

    return [
      { label: "Putaway Allocation", mode: "task", ...putawayStats },
      { label: "Bin-to-Bin Transfer", mode: "transfer", ...transferStats, inProgress: 0 },
      { label: "SL-to-SL Transfer", mode: "transfer", ...slStats, inProgress: 0 },
      { label: "WH-to-WH Transfer", mode: "transfer", ...whStats, inProgress: 0 },
      { label: "Label Printing Queue", mode: "task", ...labelStats },
    ];
  }, [
    pendingPrintItemsCount,
    putawayProgress,
    putawayTasksCount,
    slTransferProgress,
    tasks,
    transferProgress,
    whTransferProgress,
  ]);

  return (
    <div
      className={cn(
        "flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700">
            <BarChart3 className="size-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Task Progress
            </h3>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-bold">
          <span className="flex items-center gap-1 text-blue-600">
            <span className="size-2 rounded-full bg-blue-500" /> Open
          </span>
          <span className="flex items-center gap-1 text-amber-600">
            <span className="size-2 rounded-full bg-amber-500" /> In Progress
          </span>
          <span className="flex items-center gap-1 text-emerald-600">
            <span className="size-2 rounded-full bg-emerald-500" /> Completed
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 py-2">
        {taskCategories.map((cat) => {
          const isTransfer = cat.mode === "transfer";
          const inProgress = isTransfer ? 0 : cat.inProgress;
          const catTotal = cat.open + inProgress + cat.done;
          const openPct = catTotal > 0 ? (cat.open / catTotal) * 100 : 0;
          const inProgressPct = catTotal > 0 ? (inProgress / catTotal) * 100 : 0;
          const donePct = catTotal > 0 ? (cat.done / catTotal) * 100 : 0;

          return (
            <div key={cat.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="text-slate-900">{cat.label}</span>
                <span className="text-slate-500 text-[11px] font-normal">
                  {isTransfer
                    ? `${cat.open} open · ${cat.done} completed`
                    : `${cat.open} open · ${cat.inProgress} in progress · ${cat.done} completed`}
                </span>
              </div>

              {/* Stacked Horizontal Bar */}
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="bg-blue-500 transition-all duration-500"
                  style={{ width: `${openPct}%` }}
                  title={`Open: ${cat.open}`}
                />
                <div
                  className="bg-amber-400 transition-all duration-500"
                  style={{ width: `${inProgressPct}%` }}
                  title={`In Progress: ${cat.inProgress}`}
                />
                <div
                  className="bg-emerald-500 transition-all duration-500"
                  style={{ width: `${donePct}%` }}
                  title={`Completed: ${cat.done}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
