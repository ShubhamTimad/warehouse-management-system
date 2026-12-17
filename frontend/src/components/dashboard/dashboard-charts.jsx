import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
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
import { AdminTablePagination } from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppSelect } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  GAUGE,
  GAUGE_HEIGHT,
  GAUGE_INNER_TRACK_PATH,
  GAUGE_TRACK_PATH,
  GAUGE_WIDTH,
  gaugeArcs,
} from "@/components/dashboard/dashboard-gauge-math";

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
function SemiCircleGaugeCard({
  icon: Icon,
  title,
  headerRight = null,
  kpis = [],
  segments = [],
  centerValue = 0,
  centerLabel = "",
  onCenterClick,
  hoveredKey,
  onHoverKey,
  className,
}) {
  const slices = segments.map((seg) => ({
    name: seg.key,
    label: seg.label,
    value: Number(seg.value) || 0,
    color: seg.color,
    onClick: seg.onClick,
    title: seg.title,
  }));
  const arcs = gaugeArcs(slices);
  const activeSlice = hoveredKey ? slices.find((sl) => sl.name === hoveredKey) : null;
  const readoutValue = activeSlice
    ? Number(activeSlice.value || 0).toLocaleString()
    : Number(centerValue || 0).toLocaleString();
  const readoutCaption = activeSlice ? activeSlice.label : centerLabel;

  return (
    <section
      className={cn(
        "@container flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-[var(--app-shadow-surface)] transition-shadow duration-200 hover:shadow-[var(--app-shadow-elevated)]",
        className,
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/15 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-primary" aria-hidden>
            <Icon className="size-[1.125rem]" />
          </div>
          <h3 className="truncate text-[15px] leading-snug font-semibold tracking-tight text-foreground">
            {title}
          </h3>
        </div>
        {headerRight}
      </div>

      <div className="grid flex-1 grid-cols-1 items-center gap-6 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="flex min-w-0 flex-col items-center">
          <div
            className={cn("relative w-full max-w-[230px]", onCenterClick && "cursor-pointer")}
            onClick={() => onCenterClick?.()}
          >
            <svg
              viewBox={`0 0 ${GAUGE_WIDTH} ${GAUGE_HEIGHT}`}
              className="block h-auto w-full overflow-visible"
              role="group"
              aria-label={title}
            >
              <path
                d={GAUGE_INNER_TRACK_PATH}
                fill="none"
                stroke="var(--gauge-track)"
                strokeWidth="1.5"
                strokeDasharray="3 4"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                d={GAUGE_TRACK_PATH}
                fill="none"
                stroke="var(--gauge-track)"
                strokeWidth={GAUGE.stroke}
                strokeLinecap="round"
              />
              {arcs.map((arc) => {
                const seg = slices.find((sl) => sl.name === arc.name);
                const isActive = hoveredKey === arc.name;
                const dimmed = hoveredKey != null && !isActive;
                return (
                  <path
                    key={arc.name}
                    d={arc.d}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={isActive ? GAUGE.stroke + 2.5 : GAUGE.stroke}
                    strokeLinecap="round"
                    opacity={dimmed ? 0.35 : 1}
                    className="cursor-pointer transition-all duration-200"
                    role="link"
                    tabIndex={0}
                    aria-label={`${arc.label || seg?.label}: ${seg?.value ?? 0}. ${seg?.title || "Open details"}`}
                    onFocus={() => onHoverKey?.(arc.name)}
                    onBlur={() => onHoverKey?.(null)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        seg?.onClick?.();
                      }
                    }}
                    onMouseEnter={() => onHoverKey?.(arc.name)}
                    onMouseLeave={() => onHoverKey?.(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      seg?.onClick?.();
                    }}
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center text-center">
              <span className="text-[1.75rem] leading-none font-bold tabular-nums tracking-tight text-foreground">
                {readoutValue}
              </span>
              {readoutCaption ? (
                <span className="mt-1.5 max-w-[9rem] truncate text-xs font-medium text-foreground/65">
                  {readoutCaption}
                </span>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            {slices.map((sl) => {
              const isActive = hoveredKey === sl.name;
              return (
                <div
                  key={sl.name}
                  onMouseEnter={() => onHoverKey?.(sl.name)}
                  onMouseLeave={() => onHoverKey?.(null)}
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-medium text-foreground/75 transition-opacity",
                    hoveredKey != null && !isActive && "opacity-45",
                  )}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: sl.color }} aria-hidden />
                  <span>{sl.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {kpis.map((kpi) => {
            const seg = slices.find((sl) => sl.name === kpi.key);
            const isHighlighted = hoveredKey === kpi.key || kpi.active;
            return (
              <div
                key={kpi.key}
                onMouseEnter={() => onHoverKey?.(kpi.key)}
                onMouseLeave={() => onHoverKey?.(null)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors duration-150",
                  isHighlighted
                    ? "border-border bg-muted/55"
                    : "border-border/60 bg-muted/20 hover:bg-muted/35",
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg?.color || "var(--primary)" }}
                    aria-hidden
                  />
                  <span className="truncate text-xs font-medium text-foreground/70">
                    {kpi.label}
                  </span>
                </div>
                <span className="shrink-0 text-lg leading-none font-bold tabular-nums tracking-tight text-foreground">
                  {Number(kpi.value || 0).toLocaleString()}
                </span>
              </div>
            );
          })}

          {centerLabel ? (
            <div
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 px-3.5 py-2.5 text-left transition-colors duration-150 hover:border-border hover:bg-muted/45"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="size-2.5 shrink-0 rounded-full bg-foreground/20" aria-hidden />
                <span className="truncate text-xs font-medium text-foreground/70">
                  {centerLabel}
                </span>
              </div>
              <span className="shrink-0 text-lg leading-none font-bold tabular-nums tracking-tight text-foreground">
                {Number(centerValue || 0).toLocaleString()}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function isReservationInDateRange(reservation, fromDate, toDate) {
  if (!fromDate && !toDate) return true;
  const dayStr = getReservationIsoDate(reservation);
  if (!dayStr) return false;
  if (fromDate && dayStr < fromDate) return false;
  if (toDate && dayStr > toDate) return false;
  return true;
}

function ChartDateRangeControls({ fromDate, toDate, onFromChange, onToChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-slate-700">
      <label className="flex items-center gap-1">
        From
        <Input
          type="date"
                  pastDatesOnly
          value={fromDate}
          max={toDate || undefined}
          onChange={(event) => onFromChange(event.target.value)}
          className="h-6 w-[100px] rounded-md border border-slate-200 bg-white px-1.5 text-[10px] font-medium text-slate-900 shadow-none xl:h-7 xl:w-[108px] xl:text-[11px]"
        />
      </label>
      <label className="flex items-center gap-1">
        To
        <Input
          type="date"
                  pastDatesOnly
          value={toDate}
          min={fromDate || undefined}
          onChange={(event) => onToChange(event.target.value)}
          className="h-6 w-[100px] rounded-md border border-slate-200 bg-white px-1.5 text-[10px] font-medium text-slate-900 shadow-none xl:h-7 xl:w-[108px] xl:text-[11px]"
        />
      </label>
    </div>
  );
}

function parseLocalIsoDate(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function buildReceiptBuckets(receipts, getGrDay, timeframe, fromDate, toDate) {
  const today = new Date();
  const hasRange = Boolean(fromDate || toDate);
  const filteredReceipts = hasRange
    ? receipts.filter((r) => {
      const day = getGrDay(r);
      if (!day) return false;
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    })
    : receipts;

  let start = parseLocalIsoDate(fromDate);
  let end = parseLocalIsoDate(toDate);
  if (start && !end) end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!start && end) start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
  if (start && end && start > end) [start, end] = [end, start];

  const anchor = end || start || today;
  const anchorYear = anchor.getFullYear();
  const anchorMonth = String(anchor.getMonth() + 1).padStart(2, "0");

  const sumMatching = (fromIso, toIso) => {
    const matching = filteredReceipts.filter((r) => {
      const day = getGrDay(r);
      return day && day >= fromIso && day <= toIso;
    });
    return {
      matching,
      value: matching.reduce((sum, row) => sum + Number(row.count ?? 1), 0),
    };
  };

  if (timeframe === "week") {
    const monthName = anchor.toLocaleString("en-US", { month: "short" });
    const lastDayOfMonth = new Date(anchorYear, anchor.getMonth() + 1, 0).getDate();
    const buckets = [
      { label: "Week 1", subtitle: `Week 1 (${monthName})`, fromDate: `${anchorYear}-${anchorMonth}-01`, toDate: `${anchorYear}-${anchorMonth}-07` },
      { label: "Week 2", subtitle: `Week 2 (${monthName})`, fromDate: `${anchorYear}-${anchorMonth}-08`, toDate: `${anchorYear}-${anchorMonth}-14` },
      { label: "Week 3", subtitle: `Week 3 (${monthName})`, fromDate: `${anchorYear}-${anchorMonth}-15`, toDate: `${anchorYear}-${anchorMonth}-21` },
      { label: "Week 4", subtitle: `Week 4 (${monthName})`, fromDate: `${anchorYear}-${anchorMonth}-22`, toDate: `${anchorYear}-${anchorMonth}-${String(lastDayOfMonth).padStart(2, "0")}` },
    ];
    const data = buckets.map((bucket) => {
      const { matching, value } = sumMatching(bucket.fromDate, bucket.toDate);
      return { ...bucket, value, receipts: matching };
    });
    return {
      labels: data.map((b) => b.label),
      data,
      titleSubtitle: `Good Receipt Trend (${monthName} ${anchorYear})`,
    };
  }

  if (timeframe === "month") {
    const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const data = labels.map((label, idx) => {
      const monthNum = String(idx + 1).padStart(2, "0");
      const lastDay = new Date(anchorYear, idx + 1, 0).getDate();
      const bFrom = `${anchorYear}-${monthNum}-01`;
      const bTo = `${anchorYear}-${monthNum}-${String(lastDay).padStart(2, "0")}`;
      const { matching, value } = sumMatching(bFrom, bTo);
      return { label, value, subtitle: `${label} ${anchorYear}`, receipts: matching, fromDate: bFrom, toDate: bTo };
    });
    return {
      labels,
      data,
      titleSubtitle: `Good Receipt Trend (${anchorYear})`,
    };
  }

  if (timeframe === "year") {
    const labels = [
      String(anchorYear - 3),
      String(anchorYear - 2),
      String(anchorYear - 1),
      String(anchorYear),
    ];
    const data = labels.map((yearStr) => {
      const bFrom = `${yearStr}-01-01`;
      const bTo = `${yearStr}-12-31`;
      const { matching, value } = sumMatching(bFrom, bTo);
      return { label: yearStr, value, subtitle: `Year: ${yearStr}`, receipts: matching, fromDate: bFrom, toDate: bTo };
    });
    return {
      labels,
      data,
      titleSubtitle: "Good Receipt Trend",
    };
  }

  // Day view: rolling 7 days backwards from anchor date (e.g. Wed, Tue, Mon, Sun, Sat, Fri, Thu)
  const data = Array.from({ length: 7 }, (_, offset) => {
    const dayDate = new Date(anchorYear, anchor.getMonth(), anchor.getDate() - offset);
    const label = dayDate.toLocaleDateString("en-US", { weekday: "short" });
    const dateStr = dayDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const dayIso = isoDay(dayDate);
    const { matching, value } = sumMatching(dayIso, dayIso);
    return {
      label,
      value,
      subtitle: `${label} (${dateStr})`,
      receipts: matching,
      fromDate: dayIso,
      toDate: dayIso,
    };
  });

  return {
    labels: data.map((d) => d.label),
    data,
    titleSubtitle: "Good Receipt Trend (Last 7 Days)",
  };
}

const MOVEMENT_TRANSFER_STACK = [
  { key: "bin", label: "Bin-to-Bin", color: "#10b981", pageKey: "bin-transfer" },
  { key: "wh", label: "WH-to-WH", color: "#f97316", pageKey: "warehouse-transfer" },
  { key: "plant", label: "Plant-to-Plant", color: "#8b5cf6", pageKey: "plant-transfer" },
];

const MOVEMENT_LEGEND_ITEMS = [
  { key: "putaway", label: "Putaway Task", color: "#3b82f6" },
  ...MOVEMENT_TRANSFER_STACK,
  { key: "reservation", label: "Reservation", color: "#eab308" },
];

export function IssuedAndReservationChart({
  dailyRows,
  warehouseReservations = [],
  activeWarehouseCode = "",
  issueReservationCount = 0,
  returnReservationCount = 0,
  fromDate: controlledFromDate,
  toDate: controlledToDate,
  onNavigateToPage,
  className,
}) {
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const [localFromDate, setLocalFromDate] = useState(defaultFromDate);
  const [localToDate, setLocalToDate] = useState(defaultToDate);
  const isControlled = controlledFromDate !== undefined || controlledToDate !== undefined;
  const fromDate = isControlled ? (controlledFromDate ?? "") : localFromDate;
  const toDate = isControlled ? (controlledToDate ?? "") : localToDate;

  const { issueCount, returnCount } = useMemo(() => {
    if (dailyRows) {
      return dailyRows
        .filter((row) => isReservationInDateRange(row, fromDate, toDate))
        .reduce(
          (totals, row) => ({
            issueCount: totals.issueCount + Number(row.issue_count || 0),
            returnCount: totals.returnCount + Number(row.return_count || 0),
          }),
          { issueCount: 0, returnCount: 0 },
        );
    }

    const reservations = Array.isArray(warehouseReservations) ? warehouseReservations : [];
    if (reservations.length === 0) {
      if (!fromDate && !toDate) {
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
        isReservationInDateRange(reservation, fromDate, toDate),
    );

    const issues = filtered.filter(isOpenIssueReservation).length;
    const returns = filtered.filter(isReturnAgainstReservation).length;

    return {
      issueCount: issues,
      returnCount: returns,
    };
  }, [
    dailyRows,
    warehouseReservations,
    activeWarehouseCode,
    fromDate,
    toDate,
    issueReservationCount,
    returnReservationCount,
  ]);

  const total = issueCount + returnCount;
  const dateFilterParams = {
    ...(fromDate ? { fromDate } : {}),
    ...(toDate ? { toDate } : {}),
  };
  const openIssuePage = () => {
    onNavigateToPage?.("issue-reservation", dateFilterParams);
  };
  const openReturnPage = () => {
    onNavigateToPage?.("return-reservation", { tab: "return", ...dateFilterParams });
  };

  const dateRangeHeader = isControlled ? null : (
    <ChartDateRangeControls
      fromDate={fromDate}
      toDate={toDate}
      onFromChange={setLocalFromDate}
      onToChange={setLocalToDate}
    />
  );

  const centerValue =
    hoveredSegment === "return"
      ? returnCount
      : hoveredSegment === "issue"
        ? issueCount
        : total;
  const centerLabel =
    hoveredSegment === "return"
      ? "Return"
      : hoveredSegment === "issue"
        ? "Issue"
        : "Total Operation";

  return (
    <SemiCircleGaugeCard
      icon={ClipboardList}
      title="Material Reservation"
      headerRight={dateRangeHeader}
      kpis={[
        {
          key: "issue",
          value: issueCount,
          label: "Issue Against Reservation",
          onClick: openIssuePage,
          title: "Click to open Issue Against Reservation",
        },
        {
          key: "return",
          value: returnCount,
          label: "Return Against Reservation",
          onClick: openReturnPage,
          title: "Click to open Return Against Reservation",
        },
      ]}
      segments={[
        {
          key: "issue",
          label: "Issue Against Reservation",
          value: issueCount,
          color: "#f97316",
          onClick: openIssuePage,
          title: "Click to open Issue Against Reservation",
        },
        {
          key: "return",
          label: "Return Against Reservation",
          value: returnCount,
          color: "#3b82f6",
          onClick: openReturnPage,
          title: "Click to open Return Against Reservation",
        },
      ]}
      centerValue={centerValue}
      centerLabel={centerLabel}
      onCenterClick={() => (hoveredSegment === "return" ? openReturnPage() : openIssuePage())}
      hoveredKey={hoveredSegment}
      onHoverKey={setHoveredSegment}
      className={className}
    />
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
export function GoodsReceiptTrendChart({
  goodsReceipts = [],
  fromDate,
  toDate,
  onNavigateToPage,
  className,
}) {
  const [activePoint, setActivePoint] = useState(null);
  const [timeframe, setTimeframe] = useState("day"); // "day" | "week" | "month" | "year"

  const chartConfig = useMemo(() => {
    const safeReceipts = Array.isArray(goodsReceipts) ? goodsReceipts : [];
    const getGrDay = (r) => isoDay(r?.posting_date || r?.document_date || r?.created_at || r?.date);
    return buildReceiptBuckets(safeReceipts, getGrDay, timeframe, fromDate, toDate);
  }, [timeframe, goodsReceipts, fromDate, toDate]);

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
        "flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-[var(--app-shadow-surface)] transition-shadow duration-200 hover:shadow-[var(--app-shadow-elevated)]",
        className,
      )}
    >
      {/* Header section with icon, title, subtitle and pill select dropdown */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/15 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-primary">
            <BarChart3 className="size-[1.125rem]" />
          </div>
          <h3 className="truncate text-[15px] leading-snug font-semibold tracking-tight text-foreground">
            {titleSubtitle || "Good Receipt Trend"}
          </h3>
        </div>

        <AppSelect
          value={timeframe}
          onValueChange={(next) => {
            setTimeframe(next);
            setActivePoint(null);
          }}
          className="h-8 w-24 text-xs font-semibold"
        >
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
          <option value="year">Year</option>
        </AppSelect>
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
                  className="select-none tabular-nums font-mono text-[9px] font-bold fill-foreground"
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
                  className="pointer-events-none font-mono text-[11px] font-bold tabular-nums select-none fill-foreground group-hover:fill-status-info"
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
                    "pointer-events-none select-none font-bold text-[10px] fill-foreground transition-colors",
                    isHovered && "fill-status-info"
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
                "pointer-events-none absolute z-30 whitespace-nowrap rounded-md border border-foreground bg-foreground px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-md transition-transform -translate-x-1/2",
                isHighBar ? "top-2" : "-translate-y-full"
              )}
              style={{
                left: `${percentX}%`,
                ...(isHighBar ? {} : { top: `${topPercent}%` }),
              }}
            >
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-status-info">{current.label}:</span>
                <span className="tabular-nums font-bold text-white">
                  {count} {count === 1 ? "GR Unit" : "GR Unit"}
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
  serverCounts,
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
    if (serverCounts) {
      const total = serverCounts.total || 0;
      const segment = count => ({ count, pct: total ? Number((count / total * 100).toFixed(1)) : 0 });
      return { total, normal: segment(serverCounts.normal), low: segment(serverCounts.low), outOfStock: segment(serverCounts.out) };
    }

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
  }, [serverCounts, inventoryQuants, occupiedBinSummaries, activeWarehouseCode, materials]);

  const totalThreshold = stats.low.count + stats.outOfStock.count;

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

  const navigateToMaterialStatus = (tab) => {
    onNavigateToPage?.("material-master", { tab });
  };

  return (
    <SemiCircleGaugeCard
      icon={Boxes}
      title="Material at Threshold"
      kpis={[
        {
          key: "low",
          value: stats.low.count,
          label: "Low Stock",
          active: selectedStatusFilter === "Low Stock",
          onClick: () => navigateToMaterialStatus("LOW"),
          title: "Click to View Low Stock Material in Material Master",
        },
        {
          key: "out",
          value: stats.outOfStock.count,
          label: "Out of Stock",
          active: selectedStatusFilter === "Out of Stock",
          onClick: () => navigateToMaterialStatus("OUT"),
          title: "Click to View Out of Stock Material in Material Master",
        },
      ]}
      segments={[
        {
          key: "low",
          label: "Low Stock",
          value: stats.low.count,
          color: "#f97316",
          active: selectedStatusFilter === "Low Stock",
          onClick: () => navigateToMaterialStatus("LOW"),
          title: "Click to View Low Stock Material in Material Master",
        },
        {
          key: "out",
          label: "Out of Stock",
          value: stats.outOfStock.count,
          color: "#ef4444",
          active: selectedStatusFilter === "Out of Stock",
          onClick: () => navigateToMaterialStatus("OUT"),
          title: "Click to View Out of Stock Material in Material Master",
        },
      ]}
      centerValue={centerCount}
      centerLabel={centerLabel}
      hoveredKey={hoveredSegment}
      onHoverKey={setHoveredSegment}
      className={className}
    />
  );
}

// Alias for backward compatibility
export const TopMaterialsStockChart = StockStatusOverviewChart;

/**
 * 3B. Materials Requiring Attention Table Component (Matching Screenshot)
 */
export function MaterialsRequiringAttentionTable({
  serverEnabled = false,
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
  const [pageSize, setPageSize] = useState(5);

  const [remote, setRemote] = useState({ items: [], total: 0, counts: null, loading: false, error: "" });
  useEffect(() => {
    if (!serverEnabled) return;
    let alive = true;
    setRemote(r => ({ ...r, loading: true, error: "" }));
    const query = new URLSearchParams({ warehouse_code: activeWarehouseCode, status: statusFilter, show_all: String(showAll), page: String(currentPage), page_size: String(pageSize) });
    api.get(`/dashboard/material-attention?${query}`, { auth: true, dedupe: true })
      .then(result => { if (alive) setRemote({ ...result, items: result.items.map(row => ({ ...row, qty: Number(row.qty), reorderLevel: Number(row.reorderLevel) })), loading: false, error: "" }); })
      .catch(e => { if (alive) setRemote(r => ({ ...r, items: [], loading: false, error: e.message })); });
    return () => { alive = false; };
  }, [serverEnabled, activeWarehouseCode, statusFilter, showAll, currentPage, pageSize]);

  const classified = useMemo(() => {
    if (serverEnabled) return [];
    return classifyWarehouseMaterials(
      materials,
      inventoryQuants,
      occupiedBinSummaries,
      activeWarehouseCode,
    );
  }, [serverEnabled, materials, inventoryQuants, occupiedBinSummaries, activeWarehouseCode]);

  const counts = useMemo(() => {
    if (serverEnabled && remote.counts) return remote.counts;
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
  }, [classified, serverEnabled, remote.counts]);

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

  const rowTotal = serverEnabled ? remote.total : rows.length;
  const totalPages = Math.max(1, Math.ceil(rowTotal / pageSize));
  const paginatedRows = useMemo(() => {
    if (serverEnabled) return remote.items;
    const start = (currentPage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, currentPage, pageSize, serverEnabled, remote.items]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, showAll, activeWarehouseCode, pageSize]);

  return (
    <div
      id="materials-attention-table"
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-[var(--app-shadow-surface)] transition-shadow duration-200 hover:shadow-[var(--app-shadow-elevated)]",
        className,
      )}
    >
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/15 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-[15px] leading-snug font-semibold tracking-tight text-foreground">
            {statusFilter === "Low Stock"
              ? "Low Stock Material"
              : statusFilter === "Out of Stock"
                ? "Out of Stock Material"
                : "Material Requiring Attention"}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onStatusFilterChange?.("all")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-bold transition-all cursor-pointer",
                statusFilter === "all" || !statusFilter
                  ? "bg-foreground text-white shadow-[var(--app-shadow-surface)]"
                  : "bg-muted text-foreground hover:bg-muted",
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
                  ? "bg-status-warning text-white shadow-[var(--app-shadow-surface)]"
                  : "bg-status-warning/10 text-status-warning hover:bg-status-warning/10 border border-status-warning/30",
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
                  ? "bg-status-danger text-white shadow-[var(--app-shadow-surface)]"
                  : "bg-status-danger/10 text-status-danger hover:bg-status-danger/10 border border-status-danger/30",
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
              setShowAll((prev) => !prev);
              onStatusFilterChange?.("all");
              setCurrentPage(1);
            }}
            className="text-xs font-bold text-foreground hover:text-black transition-colors cursor-pointer"
          >
            {showAll ? "Show Attention Only" : "View all warehouse stock"}
          </button>
        </div>
      </div>

      {/* Table — paginated, no inner scroller */}
      <div className="my-2 overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm text-foreground">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Material Code</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Material Description</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Warehouse</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Available Qty</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">UOM</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Min. Stock</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Reorder Value</th>
              <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-10 text-center text-sm text-muted-foreground">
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
                    className="cursor-pointer transition-colors hover:bg-status-info/10"
                    title={
                      isOutOfStock
                        ? `Click to view Out of Stock material in Material Master`
                        : isLowStock
                          ? `Click to view Low Stock material in Material Master`
                          : `Click to view in Material Master`
                    }
                  >
                    <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                      {row.code}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                      {row.name}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                      {row.warehouse}
                    </td>
                    <td className={cn("px-5 py-3.5 text-sm font-medium tabular-nums", isQtyAlert ? "text-status-danger font-semibold" : "text-foreground")}>
                      {typeof row.qty === "number" ? row.qty.toLocaleString() : row.qty}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                      {row.uom}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                      {row.minStock}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                      {row.reorderLevel}
                    </td>
                    <td className="px-5 py-3.5">
                      {isOutOfStock ? (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("material-master", { tab: "OUT" });
                          }}
                          className="inline-flex items-center rounded-md bg-status-danger/10 px-2.5 py-1 text-[11px] font-bold text-status-danger border border-status-danger/30 cursor-pointer hover:bg-status-danger/10 transition-colors"
                          title="Click to View Out of Stock Material in Material Master"
                        >
                          Out of Stock
                        </span>
                      ) : isLowStock ? (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("material-master", { tab: "LOW" });
                          }}
                          className="inline-flex items-center rounded-md bg-status-warning/10 px-2.5 py-1 text-[11px] font-bold text-status-warning border border-status-warning/30 cursor-pointer hover:bg-status-warning/10 transition-colors"
                          title="Click to View Low Stock Material in Material Master"
                        >
                          Low Stock
                        </span>
                      ) : (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToPage?.("material-master", { tab: "SUFFICIENT" });
                          }}
                          className="inline-flex items-center rounded-md bg-status-success/10 px-2.5 py-1 text-[11px] font-bold text-status-success border border-status-success/30 cursor-pointer hover:bg-status-success/10 transition-colors"
                          title="Click to View Sufficient Stock Material in Material Master"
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

      {serverEnabled && remote.error ? <p role="alert" className="text-sm text-status-danger">{remote.error}</p> : null}
      {serverEnabled && remote.loading ? <p role="status" className="text-sm text-muted-foreground">Loading Materials…</p> : null}
      {/* Pagination Footer */}
      <AdminTablePagination
        page={currentPage}
        totalPages={totalPages}
        total={rowTotal}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
        pageSizeOptions={[5, 10, 25, 50]}
        className="-mx-5 -mb-5 rounded-b-[var(--app-radius-surface)]"
      />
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
  dailyRows,
  putawayTasks = [],
  goodsReceipts = [],
  binTransfers = [],
  slTransfers = [],
  whTransfers = [],
  plantTransfers = [],
  warehouseReservations = [],
  fromDate: controlledFromDate,
  toDate: controlledToDate,
  onNavigateToPage,
  className,
}) {
  const [localFromDate, setLocalFromDate] = useState(defaultFromDate);
  const [localToDate, setLocalToDate] = useState(defaultToDate);
  const isControlled = controlledFromDate !== undefined || controlledToDate !== undefined;
  const fromDate = isControlled ? (controlledFromDate ?? "") : localFromDate;
  const toDate = isControlled ? (controlledToDate ?? "") : localToDate;
  const [hoveredKey, setHoveredKey] = useState(null);

  const chart = useMemo(() => {
    const closedReservations = (Array.isArray(warehouseReservations) ? warehouseReservations : []).filter((row) => {
      const status = String(row?.status || "").trim().toUpperCase();
      const items = Array.isArray(row?.items) ? row.items : [];
      const allLinesClosed =
        items.length > 0 &&
        (items.some((it) => Number(it?.issued_quantity ?? 0) > 0) ||
          items.every((it) => Number(it?.open_quantity ?? 0) <= 0));
      if (status !== "CLOSED" && status !== "COMPLETED" && !allLinesClosed) return false;
      const day = getReservationIsoDate(row);
      if (!day) return false;
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });

    let counts = {
      putaway: countPutawayInDateRange(putawayTasks, goodsReceipts, fromDate, toDate),
      bin: countInDateRange(binTransfers, fromDate, toDate),
      wh: countInDateRange(whTransfers, fromDate, toDate),
      plant: countInDateRange(plantTransfers, fromDate, toDate),
      reservation: closedReservations.length,
    };
    if (dailyRows) {
      counts = { putaway: 0, bin: 0, wh: 0, plant: 0, reservation: 0 };
      dailyRows.forEach((row) => {
        if ((!fromDate || row.day >= fromDate) && (!toDate || row.day <= toDate) && row.key in counts) {
          counts[row.key] += Number(row.count || 0);
        }
      });
    }

    const transferSegments = MOVEMENT_TRANSFER_STACK.map((seg) => ({
      ...seg,
      count: counts[seg.key],
    }));
    const transferTotal = transferSegments.reduce((sum, seg) => sum + seg.count, 0);

    const maxCount = Math.max(0, counts.putaway, transferTotal, counts.reservation);
    const ticks = buildAxisTicks(maxCount);
    const axisMax = ticks[0] || 1;

    return {
      ticks,
      axisMax,
      columns: [
        {
          key: "putaway",
          label: "Putaway Task",
          total: counts.putaway,
          pct: (counts.putaway / axisMax) * 100,
          segments: [
            {
              key: "putaway",
              label: "Putaway Task",
              color: "#3b82f6",
              pageKey: "putaway",
              count: counts.putaway,
              pct: (counts.putaway / axisMax) * 100,
            },
          ],
          stacked: false,
        },
        {
          key: "transfer",
          label: "Transfer",
          total: transferTotal,
          pct: (transferTotal / axisMax) * 100,
          segments: transferSegments.map((seg) => ({
            ...seg,
            pct: transferTotal > 0 ? (seg.count / transferTotal) * 100 : 0,
          })),
          stacked: true,
        },
        {
          key: "reservation",
          label: "Reservation",
          total: counts.reservation,
          pct: (counts.reservation / axisMax) * 100,
          segments: [
            {
              key: "reservation",
              label: "Reservation (Closed)",
              color: "#eab308",
              pageKey: "issue-reservation",
              count: counts.reservation,
              pct: (counts.reservation / axisMax) * 100,
            },
          ],
          stacked: false,
        },
      ],
    };
  }, [
    dailyRows,
    binTransfers,
    fromDate,
    goodsReceipts,
    plantTransfers,
    putawayTasks,
    toDate,
    warehouseReservations,
    whTransfers,
  ]);

  const dateParams = {
    ...(fromDate ? { fromDate } : {}),
    ...(toDate ? { toDate } : {}),
  };

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/80 bg-card p-3 shadow-[var(--app-shadow-surface)] transition-shadow duration-200 hover:shadow-[var(--app-shadow-elevated)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border/60 pb-1.5">
        <div className="flex items-center gap-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-primary">
            <BarChart3 className="size-[1.125rem]" />
          </div>
          <h3 className="text-sm font-bold text-foreground xl:text-[15px]">Movement Count</h3>
        </div>
        {!isControlled ? (
          <ChartDateRangeControls
            fromDate={fromDate}
            toDate={toDate}
            onFromChange={setLocalFromDate}
            onToChange={setLocalToDate}
          />
        ) : null}
      </div>

      {/* Plot Area */}
      <div className="mt-1.5 flex min-h-0 flex-1 gap-2">
        {/* Y-Axis */}
        <div className="flex h-full w-4 flex-col justify-between pb-6 pt-5 text-right text-[10px] font-bold text-foreground tabular-nums dark:text-slate-100 xl:w-5">
          {chart.ticks.map((tick) => (
            <span key={tick} className="leading-none">
              {tick}
            </span>
          ))}
        </div>

        {/* Bars + X-Axis Labels */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 border-b border-l border-border">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {chart.ticks.map((tick, idx) => (
                <div
                  key={`grid-${tick}`}
                  className={cn(
                    "border-t",
                    idx === chart.ticks.length - 1 ? "border-transparent" : "border-dashed border-border/60",
                  )}
                />
              ))}
            </div>

            <div className="relative flex h-full items-end justify-around gap-3 px-2 pt-5 xl:px-4">
              {chart.columns.map((col) => {
                const activeSegments = col.stacked
                  ? col.segments.filter((seg) => seg.count > 0)
                  : col.segments;
                const barOpacity =
                  hoveredKey && !col.segments.some((seg) => seg.key === hoveredKey) ? 0.55 : 1;

                let runningBottomPct = 0;
                const hoveredSegment = activeSegments.reduce((found, seg) => {
                  const segHeightPct = col.stacked ? seg.pct : 100;
                  const midInBarPct = runningBottomPct + segHeightPct / 2;
                  runningBottomPct += segHeightPct;
                  if (seg.key === hoveredKey) {
                    return {
                      ...seg,
                      bottomPct: (col.pct * midInBarPct) / 100,
                    };
                  }
                  return found;
                }, null);

                return (
                  <div
                    key={col.key}
                    className="relative flex h-full w-16 flex-col items-center justify-end sm:w-20 xl:w-24"
                  >
                    {hoveredSegment ? (
                      <div
                        className={cn(
                          "pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-md",
                          col.stacked ? "translate-y-1/2" : col.pct > 75 ? "top-2" : "",
                        )}
                        style={
                          col.stacked
                            ? {
                              bottom: `${Math.min(82, Math.max(10, hoveredSegment.bottomPct))}%`,
                            }
                            : col.pct > 75
                              ? undefined
                              : {
                                bottom: `calc(${col.pct}% + 1.5rem)`,
                              }
                        }
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: hoveredSegment.color }}
                          />
                          <span className="text-slate-200">{hoveredSegment.label}:</span>
                          <span className="tabular-nums font-bold text-white">
                            {hoveredSegment.count.toLocaleString()}
                          </span>
                        </div>
                        {!col.stacked && col.pct <= 75 ? (
                          <span className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                        ) : null}
                      </div>
                    ) : null}

                    <span className="mb-1 text-xs font-bold leading-none text-foreground tabular-nums">
                      {col.total.toLocaleString()}
                    </span>

                    {col.total > 0 ? (
                      <div
                        className="flex w-full flex-col-reverse overflow-hidden rounded-t-[4px] shadow-2xs transition-opacity duration-200"
                        style={{
                          height: `${col.pct}%`,
                          minHeight: "0.75rem",
                          opacity: barOpacity,
                        }}
                      >
                        {activeSegments.map((seg) => (
                          <button
                            key={seg.key}
                            type="button"
                            onMouseEnter={() => setHoveredKey(seg.key)}
                            onMouseLeave={() => setHoveredKey(null)}
                            onClick={() =>
                              onNavigateToPage?.(
                                seg.pageKey,
                                seg.key === "reservation"
                                  ? { ...dateParams, tab: "closed" }
                                  : dateParams,
                              )
                            }
                            aria-label={`${seg.label}: ${seg.count.toLocaleString()}`}
                            className="relative flex w-full cursor-pointer items-center justify-center transition-all hover:brightness-110 focus:outline-none"
                            style={{
                              height: col.stacked ? `${seg.pct}%` : "100%",
                              backgroundColor: seg.color,
                              minHeight: col.stacked ? "4px" : undefined,
                            }}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {/* X-Axis Labels */}
          <div className="flex h-6 shrink-0 items-center justify-around gap-3 px-2 xl:px-4">
            {chart.columns.map((col) => (
              <span
                key={`xlabel-${col.key}`}
                className="w-16 truncate text-center text-[11px] font-bold text-slate-800 sm:w-20 xl:w-24"
              >
                {col.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Non-Clickable Legend Pill */}
      <div className="mt-1.5 flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-lg border border-border/60 bg-slate-50/80 px-2.5 py-1">
        {MOVEMENT_LEGEND_ITEMS.map((item) => (
          <div
            key={`legend-${item.key}`}
            className="flex select-none items-center gap-1.5 text-[11px] font-semibold text-foreground/80"
          >
            <span
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: item.color }}
            />
            <span>{item.label}</span>
          </div>
        ))}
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
        "flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-[var(--app-shadow-surface)] transition-shadow duration-200 hover:shadow-[var(--app-shadow-elevated)]",
        className,
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/15 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-primary">
            <BarChart3 className="size-[1.125rem]" />
          </div>
          <h3 className="truncate text-[15px] leading-snug font-semibold tracking-tight text-foreground">
            Task Progress
          </h3>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-medium">
          <span className="flex items-center gap-1 text-status-info">
            <span className="size-2 rounded-full bg-status-info" /> Open
          </span>
          <span className="flex items-center gap-1 text-status-warning">
            <span className="size-2 rounded-full bg-status-warning" /> In Progress
          </span>
          <span className="flex items-center gap-1 text-status-success">
            <span className="size-2 rounded-full bg-status-success" /> Completed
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
                <span className="text-foreground">{cat.label}</span>
                <span className="text-muted-foreground text-[11px] font-normal">
                  {isTransfer
                    ? `${cat.open} open · ${cat.done} completed`
                    : `${cat.open} open · ${cat.inProgress} in progress · ${cat.done} completed`}
                </span>
              </div>

              {/* Stacked Horizontal Bar */}
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="bg-status-info transition-all duration-500"
                  style={{ width: `${openPct}%` }}
                  title={`Open: ${cat.open}`}
                />
                <div
                  className="bg-status-warning/60 transition-all duration-500"
                  style={{ width: `${inProgressPct}%` }}
                  title={`In Progress: ${cat.inProgress}`}
                />
                <div
                  className="bg-status-success transition-all duration-500"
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
