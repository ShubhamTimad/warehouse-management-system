import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardList,
  Clock,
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
import { cn } from "@/lib/utils";

/**
 * 1. Storage Bin Capacity Donut Chart Component
 */
/**
 * 1. Issued and Reservation Against Order Donut Chart Component
 */
export function IssuedAndReservationChart({
  issueReservationCount = 0,
  returnReservationCount = 0,
  className,
}) {
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const total = issueReservationCount + returnReservationCount;
  const issuePct =
    total > 0
      ? Math.round((issueReservationCount / total) * 100)
      : issueReservationCount > 0
        ? 100
        : 50;

  // SVG Donut Calculations
  const radius = 68;
  const circumference = 2 * Math.PI * radius; // ~427.25
  const issueOffset = total > 0
    ? circumference - (issuePct / 100) * circumference
    : circumference * 0.5;

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
            <ClipboardList className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Material Reservation
            </h3>
          </div>
        </div>
      </div>

      <div className="my-4 flex flex-col sm:flex-row items-center justify-around gap-6">
        {/* Donut SVG Ring */}
        <div className="relative flex items-center justify-center">
          <svg className="size-44 -rotate-90 transform" viewBox="0 0 160 160">
            {/* Background Circle (Return Against Reservation - Blue) */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              className="stroke-blue-100 transition-all duration-300 cursor-pointer hover:stroke-blue-200"
              strokeWidth="20"
              fill="transparent"
              onMouseEnter={() => setHoveredSegment("return")}
              onMouseLeave={() => setHoveredSegment(null)}
            />
            {/* Foreground Arc (Issue Against Reservation - Amber) */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              className="stroke-amber-500 transition-all duration-700 ease-out cursor-pointer hover:stroke-amber-600"
              strokeWidth="20"
              strokeDasharray={circumference}
              strokeDashoffset={issueOffset}
              strokeLinecap="round"
              fill="transparent"
              onMouseEnter={() => setHoveredSegment("issue")}
              onMouseLeave={() => setHoveredSegment(null)}
            />
          </svg>

          {/* Center Info Text */}
          <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {hoveredSegment === "return"
                ? returnReservationCount.toLocaleString()
                : hoveredSegment === "issue"
                  ? issueReservationCount.toLocaleString()
                  : total.toLocaleString()}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {hoveredSegment === "return"
                ? "Return"
                : hoveredSegment === "issue"
                  ? "Issue"
                  : "Total Ops"}
            </span>
          </div>
        </div>

        {/* Legend & Breakdown Cards */}
        <div className="flex flex-col gap-3 w-full sm:w-auto flex-1 max-w-sm">
          <div
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border p-3 transition-all cursor-pointer",
              hoveredSegment === "issue"
                ? "border-amber-400 bg-amber-50/90 shadow-2xs"
                : "border-slate-100 bg-slate-50/60 hover:bg-amber-50/50 hover:border-amber-200",
            )}
            onMouseEnter={() => setHoveredSegment("issue")}
            onMouseLeave={() => setHoveredSegment(null)}
          >
            <div className="flex items-center gap-2.5">
              <span className="size-3 rounded-full bg-amber-500 shadow-2xs" />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Issue Against Reservation
                </p>
              </div>
            </div>
            <span className="text-base font-extrabold text-amber-700 tabular-nums">
              {issueReservationCount.toLocaleString()}
            </span>
          </div>

          <div
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border p-3 transition-all cursor-pointer",
              hoveredSegment === "return"
                ? "border-blue-400 bg-blue-50/90 shadow-2xs"
                : "border-slate-100 bg-slate-50/60 hover:bg-blue-50/50 hover:border-blue-200",
            )}
            onMouseEnter={() => setHoveredSegment("return")}
            onMouseLeave={() => setHoveredSegment(null)}
          >
            <div className="flex items-center gap-2.5">
              <span className="size-3 rounded-full bg-blue-500 shadow-2xs" />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Return Against Reservation
                </p>
              </div>
            </div>
            <span className="text-base font-extrabold text-blue-700 tabular-nums">
              {returnReservationCount.toLocaleString()}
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
export function GoodsReceiptTrendChart({ goodsReceipts = [], className }) {
  const [activePoint, setActivePoint] = useState(null);
  const [timeframe, setTimeframe] = useState("day"); // "day" | "week" | "month" | "year"

  const chartConfig = useMemo(() => {
    const safeReceipts = Array.isArray(goodsReceipts) ? goodsReceipts : [];

    if (timeframe === "week") {
      const labels = ["Week 1", "Week 2", "Week 3", "Week 4"];
      const counts = [0, 0, 0, 0];
      safeReceipts.forEach((r) => {
        const rawDate = r.created_at || r.posting_date || r.date;
        const dt = rawDate ? new Date(rawDate) : null;
        if (dt && !isNaN(dt.getTime())) {
          const dayOfMonth = dt.getDate();
          const weekIdx = Math.min(Math.floor((dayOfMonth - 1) / 7), 3);
          counts[weekIdx] += 1;
        }
      });
      const data = labels.map((label, idx) => ({
        label,
        value: counts[idx],
        subtitle: label,
      }));
      return {
        labels,
        data,
        titleSubtitle: "Inbound Goods Receipts",
      };
    }

    if (timeframe === "month") {
      const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const counts = new Array(12).fill(0);
      safeReceipts.forEach((r) => {
        const rawDate = r.created_at || r.posting_date || r.date;
        const dt = rawDate ? new Date(rawDate) : null;
        if (dt && !isNaN(dt.getTime())) {
          const monthIdx = dt.getMonth();
          counts[monthIdx] += 1;
        }
      });
      const data = labels.map((label, idx) => ({
        label,
        value: counts[idx],
        subtitle: `Month: ${label}`,
      }));
      return {
        labels,
        data,
        titleSubtitle: "Inbound Goods Receipts",
      };
    }

    if (timeframe === "year") {
      const currentYear = new Date().getFullYear();
      const labels = [
        String(currentYear - 3),
        String(currentYear - 2),
        String(currentYear - 1),
        String(currentYear),
      ];
      const counts = new Array(4).fill(0);
      safeReceipts.forEach((r) => {
        const rawDate = r.created_at || r.posting_date || r.date;
        const dt = rawDate ? new Date(rawDate) : null;
        if (dt && !isNaN(dt.getTime())) {
          const yearStr = String(dt.getFullYear());
          const idx = labels.indexOf(yearStr);
          if (idx !== -1) {
            counts[idx] += 1;
          }
        }
      });
      const data = labels.map((label, idx) => ({
        label,
        value: counts[idx],
        subtitle: `Year: ${label}`,
      }));
      return {
        labels,
        data,
        titleSubtitle: "Inbound Goods Receipts ",
      };
    }

    // Default: Day (7 days of current week)
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const dayIndices = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
    const counts = new Array(7).fill(0);
    safeReceipts.forEach((r) => {
      const rawDate = r.created_at || r.posting_date || r.date;
      const dt = rawDate ? new Date(rawDate) : null;
      if (dt && !isNaN(dt.getTime())) {
        const dayIdx = dayIndices[dt.getDay()];
        if (dayIdx !== undefined) {
          counts[dayIdx] += 1;
        }
      }
    });
    const data = labels.map((label, idx) => ({
      label,
      value: counts[idx],
      subtitle: `Day ${idx + 1}`,
    }));
    return {
      labels,
      data,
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
        "flex h-full min-h-[22rem] flex-col rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      {/* Header section with icon, title, subtitle and pill select dropdown */}
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg border border-blue-100 bg-blue-50/80 text-blue-600 shadow-2xs">
            <BarChart3 className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-snug text-slate-900">
              {titleSubtitle || "Good Receipt Trend"}
            </h3>
          </div>
        </div>

        {/* Dropdown with Calendar Icon inside rounded pill */}
        <div className="relative flex h-8 items-center rounded-lg border border-slate-200 bg-white pl-2.5 pr-8 shadow-2xs transition-colors hover:border-slate-300">
          <Calendar className="size-3.5 shrink-0 text-slate-700" />
          <select
            value={timeframe}
            onChange={(e) => {
              setTimeframe(e.target.value);
              setActivePoint(null);
            }}
            aria-label="Select goods receipt trend timeframe"
            className="h-full cursor-pointer appearance-none bg-transparent pl-2 text-xs font-semibold text-slate-800 focus:outline-none"
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
            <option value="year">Year</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-slate-500" />
        </div>
      </div>

      {/* SVG Bar Chart with Y-Axis scale, grid lines & X-Axis labels */}
      <div className="relative flex min-h-0 flex-1">
        <svg
          viewBox="0 0 640 240"
          preserveAspectRatio="none"
          className="h-full min-h-56 w-full overflow-visible"
        >
          <defs>
            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
            <linearGradient id="barGradientHover" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#2563eb" />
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
                  y={tickY + 4}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="11"
                  fontWeight="400"
                  className="select-none tabular-nums"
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
            const barWidth = Math.max(barContainerWidth * 0.62, 8);
            const barCenterX = chartLeft + idx * barContainerWidth + barContainerWidth / 2;
            const x = barCenterX - barWidth / 2;
            const baselineY = 200;
            const maxBarHeight = 175;
            const isZero = d.value === 0;
            const barHeight = isZero ? 4 : Math.max((d.value / yMax) * maxBarHeight, 10);
            const y = baselineY - barHeight;
            const isHovered = activePoint === idx;

            const valueY = isZero ? baselineY - 10 : y - 8;
            const valueColor = isZero ? "#475569" : "#2563eb";
            const valueFontSize = numBars > 20 ? (isZero ? "9" : "11") : numBars > 10 ? (isZero ? "11" : "13") : (isZero ? "13" : "16");
            const valueFontWeight = isZero ? "500" : "700";
            const xAxisFontSize = numBars > 20 ? "10" : numBars > 10 ? "11" : "12";
            const cornerRadius = isZero ? 2 : Math.min(barWidth / 3, 8);

            return (
              <g key={idx} className="cursor-pointer">
                {/* Invisible hover capture zone */}
                <rect
                  x={chartLeft + idx * barContainerWidth}
                  y="0"
                  width={barContainerWidth}
                  height={240}
                  fill="transparent"
                  onMouseEnter={() => setActivePoint(idx)}
                  onMouseLeave={() => setActivePoint(null)}
                />

                {/* Value Label above bar */}
                <text
                  x={barCenterX}
                  y={valueY}
                  textAnchor="middle"
                  fill={valueColor}
                  fontSize={valueFontSize}
                  fontWeight={valueFontWeight}
                  className="tabular-nums select-none"
                >
                  {d.value}
                </text>

                {/* Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={cornerRadius}
                  ry={cornerRadius}
                  fill={isHovered ? "url(#barGradientHover)" : "url(#barGradient)"}
                  className="transition-all duration-200"
                />

                {/* X-Axis Label */}
                <text
                  x={barCenterX}
                  y={226}
                  textAnchor="middle"
                  fill="#475569"
                  fontSize={xAxisFontSize}
                  fontWeight="500"
                  className="select-none"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {activePoint !== null ? (
          <div
            className="absolute -top-3 z-20 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md pointer-events-none transform -translate-x-1/2 transition-all"
            style={{
              left: `${(36 / 640) * 100 + ((activePoint + 0.5) / trendData.length) * ((628 - 36) / 640) * 100}%`,
            }}
          >
            {trendData[activePoint].label}: {trendData[activePoint].value} GR Units
          </div>
        ) : null}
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
    if (inBins && hasReorder && qtyInBins <= reorder) {
      status = "Low Stock";
    } else if (inBins) {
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
  className,
}) {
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
        noMovement: { count: 0, pct: 0 },
      };
    }

    let normalCount = 0;
    let lowCount = 0;
    let outOfStockCount = 0;
    let noMovementCount = 0;

    classified.forEach((row) => {
      if (row.status === "Out of Stock") outOfStockCount++;
      else if (row.status === "Low Stock") lowCount++;
      else if (row.status === "No Movement") noMovementCount++;
      else normalCount++;
    });

    const normalPct = Number(((normalCount / total) * 100).toFixed(1));
    const lowPct = Number(((lowCount / total) * 100).toFixed(1));
    const outOfStockPct = Number(((outOfStockCount / total) * 100).toFixed(1));
    const noMovementPct = Number(((noMovementCount / total) * 100).toFixed(1));

    return {
      total,
      normal: { count: normalCount, pct: normalPct },
      low: { count: lowCount, pct: lowPct },
      outOfStock: { count: outOfStockCount, pct: outOfStockPct },
      noMovement: { count: noMovementCount, pct: noMovementPct },
    };
  }, [inventoryQuants, occupiedBinSummaries, activeWarehouseCode, materials]);

  // Donut SVG parameters
  const radius = 64;
  const circumference = 2 * Math.PI * radius; // ~402.12

  const normalArc = (stats.normal.pct / 100) * circumference;
  const lowArc = (stats.low.pct / 100) * circumference;
  const outArc = (stats.outOfStock.pct / 100) * circumference;
  const noMoveArc = (stats.noMovement.pct / 100) * circumference;

  const normalOffset = 0;
  const lowOffset = -(normalArc);
  const outOffset = -(normalArc + lowArc);
  const noMoveOffset = -(normalArc + lowArc + outArc);

  const warehouseLabel = String(activeWarehouseCode || "").trim().toUpperCase();

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-sm font-bold text-slate-900">
          Material at Threshold
        </h3>
        {warehouseLabel ? (
          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700">
            {warehouseLabel}
          </span>
        ) : null}
      </div>

      {/* Main Content: Donut + Legend List */}
      <div className="my-4 flex flex-col items-center justify-between gap-6 sm:flex-row sm:items-center">
        {/* Left: Donut Chart with Center Total */}
        <div className="relative flex size-44 shrink-0 items-center justify-center">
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
            {/* Sufficient Stock Arc (Green) */}
            {stats.normal.pct > 0 && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#22c55e"
                strokeWidth="20"
                strokeDasharray={`${normalArc} ${circumference}`}
                strokeDashoffset={normalOffset}
                className="transition-all duration-700 ease-out"
              />
            )}
            {/* Low Stock Arc (Orange/Amber) */}
            {stats.low.pct > 0 && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#f97316"
                strokeWidth="20"
                strokeDasharray={`${lowArc} ${circumference}`}
                strokeDashoffset={lowOffset}
                className="transition-all duration-700 ease-out"
              />
            )}
            {/* Out of Stock Arc (Red) */}
            {stats.outOfStock.pct > 0 && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#ef4444"
                strokeWidth="20"
                strokeDasharray={`${outArc} ${circumference}`}
                strokeDashoffset={outOffset}
                className="transition-all duration-700 ease-out"
              />
            )}
            {/* No Movement Arc (Gray) */}
            {stats.noMovement.pct > 0 && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="20"
                strokeDasharray={`${noMoveArc} ${circumference}`}
                strokeDashoffset={noMoveOffset}
                className="transition-all duration-700 ease-out"
              />
            )}
          </svg>

          {/* Donut Center Counter */}
          <div className="absolute flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-black text-slate-900 leading-none tracking-tight">
              {(stats.low.count + stats.outOfStock.count).toLocaleString()}
            </span>
            <span className="text-[11px] font-semibold text-slate-400 mt-1">
              Need Attention
            </span>
          </div>
        </div>

        {/* Right: Legend Breakdown List */}
        <div className="flex w-full flex-col justify-center space-y-3.5 sm:w-60">
          {/* Sufficient Stock */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-semibold text-slate-700">Sufficient Stock</span>
            </div>
            <div className="font-mono text-xs font-bold text-slate-900">
              {stats.normal.count.toLocaleString()}
            </div>
          </div>

          {/* Low Stock */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-orange-500 shrink-0" />
              <span className="font-semibold text-slate-700">Low Stock</span>
            </div>
            <div className="font-mono text-xs font-bold text-slate-900">
              {stats.low.count.toLocaleString()}
            </div>
          </div>

          {/* Out of Stock */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-rose-500 shrink-0" />
              <span className="font-semibold text-slate-700">Out of Stock</span>
            </div>
            <div className="font-mono text-xs font-bold text-slate-900">
              {stats.outOfStock.count.toLocaleString()}
            </div>
          </div>

          {/* No Movement */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-slate-300 shrink-0" />
              <span className="font-semibold text-slate-700">No Movement</span>
            </div>
            <div className="font-mono text-xs font-bold text-slate-900">
              {stats.noMovement.count.toLocaleString()}
            </div>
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
  className,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const pageSize = 5;

  const rows = useMemo(() => {
    const calculated = classifyWarehouseMaterials(
      materials,
      inventoryQuants,
      occupiedBinSummaries,
      activeWarehouseCode,
    );
    if (calculated.length === 0) return [];

    if (showAll) {
      return calculated.sort((a, b) => a.qty - b.qty);
    }

    // Filter to materials requiring attention (Low Stock or Out of Stock)
    const attentionItems = calculated.filter(
      (item) => item.status === "Low Stock" || item.status === "Out of Stock",
    );

    return (attentionItems.length > 0 ? attentionItems : calculated).sort(
      (a, b) => a.qty - b.qty,
    );
  }, [inventoryQuants, occupiedBinSummaries, activeWarehouseCode, materials, showAll]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, currentPage]);

  return (
    <div
      className={cn(
        "flex flex-col rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
          MATERIALS REQUIRING ATTENTION
        </h3>
        <button
          type="button"
          onClick={() => {
            setShowAll((prev) => !prev);
            setCurrentPage(1);
          }}
          className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors"
        >
          {showAll ? "Show Attention Only" : "View all"}
        </button>
      </div>

      {/* Table */}
      <div className="my-2 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-slate-500 font-bold">
              <th className="py-3 px-3">Material Code</th>
              <th className="py-3 px-3">Material Name</th>
              <th className="py-3 px-3">Warehouse</th>
              <th className="py-3 px-3">Available Qty</th>
              <th className="py-3 px-3">UOM</th>
              <th className="py-3 px-3">Min. Stock</th>
              <th className="py-3 px-3">Reorder Value</th>
              <th className="py-3 px-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedRows.map((row) => {
              const isOutOfStock = row.status === "Out of Stock";
              const isLowStock = row.status === "Low Stock";
              const isQtyAlert = row.qty === 0 || row.qty <= row.minStock;

              return (
                <tr key={row.code} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-3 font-mono font-medium text-slate-700">
                    {row.code}
                  </td>
                  <td className="py-3.5 px-3 font-medium text-slate-800">
                    {row.name}
                  </td>
                  <td className="py-3.5 px-3 text-slate-500 font-medium">
                    {row.warehouse}
                  </td>
                  <td className={cn("py-3.5 px-3 font-bold", isQtyAlert ? "text-rose-600" : "text-slate-900")}>
                    {typeof row.qty === "number" ? row.qty.toLocaleString() : row.qty}
                  </td>
                  <td className="py-3.5 px-3 text-slate-500 font-medium">
                    {row.uom}
                  </td>
                  <td className="py-3.5 px-3 font-medium text-slate-700">
                    {row.minStock}
                  </td>
                  <td className="py-3.5 px-3 font-medium text-slate-700">
                    {row.reorderLevel}
                  </td>
                  <td className="py-3.5 px-3">
                    {isOutOfStock ? (
                      <span className="inline-flex items-center rounded-md bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 border border-rose-100">
                        Out of Stock
                      </span>
                    ) : isLowStock ? (
                      <span className="inline-flex items-center rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 border border-amber-100">
                        Low Stock
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-100">
                        Sufficient Stock
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500">
        <div>
          Showing {rows.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{" "}
          {Math.min(currentPage * pageSize, rows.length)} of {rows.length} entries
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
      { label: "Putaway Allocation", ...putawayStats },
      { label: "Bin Transfer Tasks", ...transferStats },
      { label: "SL to SL transfer", ...slStats },
      { label: "WH to WH transfer", ...whStats },
      { label: "Label Printing Queue", ...labelStats },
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
        "flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
            <BarChart3 className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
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

      <div className="my-4 flex flex-col gap-4">
        {taskCategories.map((cat) => {
          const catTotal = cat.open + cat.inProgress + cat.done;
          const openPct = catTotal > 0 ? (cat.open / catTotal) * 100 : 0;
          const inProgressPct = catTotal > 0 ? (cat.inProgress / catTotal) * 100 : 0;
          const donePct = catTotal > 0 ? (cat.done / catTotal) * 100 : 0;

          return (
            <div key={cat.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-800">{cat.label}</span>
                <span className="text-slate-500 text-[11px] font-normal">
                  {cat.open} open · {cat.inProgress} in progress · {cat.done} completed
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
