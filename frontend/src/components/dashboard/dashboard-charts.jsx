import React, { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Package,
  PieChart,
  TrendingUp,
  Warehouse,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 1. Storage Bin Capacity Donut Chart Component
 */
export function StorageCapacityDonutChart({
  occupiedCount = 0,
  emptyCount = 0,
  className,
}) {
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const total = occupiedCount + emptyCount;
  const occupiedPct = total > 0 ? Math.round((occupiedCount / total) * 100) : 0;
  const freePct = 100 - occupiedPct;

  // SVG Donut Calculations
  const radius = 68;
  const circumference = 2 * Math.PI * radius; // ~427.25
  const occupiedOffset = circumference - (occupiedPct / 100) * circumference;

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
            <PieChart className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Storage Bin Capacity
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Real-time bin occupancy distribution
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
          <Activity className="size-3 animate-pulse" />
          Live
        </span>
      </div>

      <div className="my-4 flex flex-col sm:flex-row items-center justify-around gap-6">
        {/* Donut SVG Ring */}
        <div className="relative flex items-center justify-center">
          <svg className="size-44 -rotate-90 transform" viewBox="0 0 160 160">
            {/* Background Circle (Free Bins) */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              className="stroke-emerald-100 transition-all duration-300 cursor-pointer hover:stroke-emerald-200"
              strokeWidth="20"
              fill="transparent"
              onMouseEnter={() => setHoveredSegment("free")}
              onMouseLeave={() => setHoveredSegment(null)}
            />
            {/* Occupied Circle (Occupied Bins) */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              className="stroke-indigo-600 transition-all duration-700 ease-out cursor-pointer hover:stroke-indigo-700"
              strokeWidth="20"
              strokeDasharray={circumference}
              strokeDashoffset={occupiedOffset}
              strokeLinecap="round"
              fill="transparent"
              onMouseEnter={() => setHoveredSegment("occupied")}
              onMouseLeave={() => setHoveredSegment(null)}
            />
          </svg>

          {/* Center Info Text */}
          <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {hoveredSegment === "free"
                ? emptyCount.toLocaleString()
                : occupiedCount.toLocaleString()}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {hoveredSegment === "free"
                ? "Available Bins"
                : "Occupied Bins"}
            </span>
          </div>
        </div>

        {/* Legend & Breakdown */}
        <div className="flex flex-col gap-3 w-full sm:w-auto">
          <div
            className={cn(
              "flex items-center justify-between gap-4 rounded-lg border p-2.5 transition-all",
              hoveredSegment === "occupied"
                ? "border-indigo-300 bg-indigo-50/80 shadow-2xs"
                : "border-slate-100 bg-slate-50/50",
            )}
          >
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-indigo-600 shadow-2xs" />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Occupied Bins
                </p>
                <p className="text-[11px] text-slate-500 font-medium">
                  {occupiedCount} active quants
                </p>
              </div>
            </div>
            <span className="text-xs font-extrabold text-indigo-700 tabular-nums">
              {occupiedCount.toLocaleString()} Bins
            </span>
          </div>

          <div
            className={cn(
              "flex items-center justify-between gap-4 rounded-lg border p-2.5 transition-all",
              hoveredSegment === "free"
                ? "border-emerald-300 bg-emerald-50/80 shadow-2xs"
                : "border-slate-100 bg-slate-50/50",
            )}
          >
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-emerald-400 shadow-2xs" />
              <div>
                <p className="text-xs font-bold text-slate-900">Available Bins</p>
                <p className="text-[11px] text-slate-500 font-medium">
                  {emptyCount} ready for putaway
                </p>
              </div>
            </div>
            <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
              {emptyCount.toLocaleString()} Bins
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span>Total Configured Bins: <strong className="text-slate-800">{total}</strong></span>
        <span className="font-semibold text-indigo-600">Capacity Telemetry</span>
      </div>
    </div>
  );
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
        titleSubtitle: "Inbound Goods Receipts (Weekly Throughput)",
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
        titleSubtitle: "Inbound Goods Receipts (Monthly Throughput)",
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
        titleSubtitle: "Inbound Goods Receipts (Yearly Throughput)",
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
      titleSubtitle: "Inbound Goods Receipts (7-Day Throughput)",
    };
  }, [timeframe, goodsReceipts]);

  const { labels, data: trendData, titleSubtitle } = chartConfig;
  const maxValue = Math.max(...trendData.map((d) => d.value), 5);
  const chartHeight = 140;

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
            <BarChart3 className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Receiving Velocity Trend
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              {titleSubtitle}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="size-3.5 text-slate-400" />
          <select
            value={timeframe}
            onChange={(e) => {
              setTimeframe(e.target.value);
              setActivePoint(null);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs focus:border-blue-500 focus:bg-white focus:outline-none cursor-pointer hover:border-slate-300"
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
            <option value="year">Year</option>
          </select>
        </div>
      </div>

      {/* SVG Bar Chart */}
      <div className="relative my-4 flex justify-center">
        <svg
          viewBox={`0 0 350 ${chartHeight}`}
          className="w-full h-36 overflow-visible"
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

          {/* Horizontal Grid lines */}
          <line x1="0" y1="10" x2="350" y2="10" stroke="#f1f5f9" strokeDasharray="4 4" />
          <line x1="0" y1={chartHeight / 2} x2="350" y2={chartHeight / 2} stroke="#f1f5f9" strokeDasharray="4 4" />
          <line x1="0" y1={chartHeight - 5} x2="350" y2={chartHeight - 5} stroke="#e2e8f0" />

          {/* Vertical Bars */}
          {trendData.map((d, idx) => {
            const numBars = trendData.length;
            const barContainerWidth = 350 / numBars;
            const barWidth = Math.min(barContainerWidth * 0.45, 24);
            const x = idx * barContainerWidth + (barContainerWidth - barWidth) / 2;
            const maxBarHeight = chartHeight - 25;
            const barHeight = Math.max((d.value / maxValue) * maxBarHeight, d.value > 0 ? 6 : 3);
            const y = chartHeight - 5 - barHeight;
            const isHovered = activePoint === idx;

            return (
              <g key={idx} className="cursor-pointer">
                {/* Invisible hover capture zone */}
                <rect
                  x={idx * barContainerWidth}
                  y="0"
                  width={barContainerWidth}
                  height={chartHeight}
                  fill="transparent"
                  onMouseEnter={() => setActivePoint(idx)}
                  onMouseLeave={() => setActivePoint(null)}
                />
                {/* Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx="4"
                  ry="4"
                  fill={isHovered ? "url(#barGradientHover)" : "url(#barGradient)"}
                  className="transition-all duration-200"
                />
                {/* Value Label above bar if non-zero */}
                {d.value > 0 ? (
                  <text
                    x={x + barWidth / 2}
                    y={y - 4}
                    textAnchor="middle"
                    className="fill-slate-600 text-[10px] font-bold tabular-nums"
                  >
                    {d.value}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {activePoint !== null ? (
          <div
            className="absolute -top-3 z-20 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md pointer-events-none transform -translate-x-1/2 transition-all"
            style={{
              left: `${((activePoint + 0.5) / trendData.length) * 100}%`,
            }}
          >
            {trendData[activePoint].label}: {trendData[activePoint].value} GR Units
          </div>
        ) : null}
      </div>

      {/* X-Axis Labels */}
      <div className="flex justify-between border-t border-slate-100 pt-2 text-[11px] font-semibold text-slate-400">
        {labels.map((d) => (
          <span key={d} className="flex-1 text-center truncate">
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * 3. Top Materials Stock Bar Chart Component
 */
export function TopMaterialsStockChart({ occupiedBinSummaries = [], materials: propMaterials = [], className }) {
  const materials = useMemo(() => {
    if (Array.isArray(occupiedBinSummaries) && occupiedBinSummaries.length > 0) {
      const summaryMap = new Map();
      occupiedBinSummaries.forEach((bin) => {
        const code = bin.materialCodeDisplay || "UNKNOWN";
        const name = bin.materialName || code;
        const qty = Number(bin.totalAvailableQty || 0);
        const uom = bin.uom || "UNIT";
        const existing = summaryMap.get(code) || { code, name, qty: 0, uom };
        existing.qty += qty;
        summaryMap.set(code, existing);
      });

      const list = Array.from(summaryMap.values()).sort((a, b) => b.qty - a.qty).slice(0, 4);
      const maxQty = list[0]?.qty || 1;
      return list.map((item) => ({
        ...item,
        pct: Math.max(10, Math.round((item.qty / maxQty) * 100)),
      }));
    }

    if (Array.isArray(propMaterials) && propMaterials.length > 0) {
      return propMaterials.slice(0, 4).map((m) => ({
        code: m.material_code,
        name: m.material_name,
        qty: 0,
        uom: m.base_uom || "PCS",
        pct: 0,
      }));
    }

    return [
      { code: "MAT-SER-01", name: "Electronic Control Unit (ECU-v4)", qty: 0, uom: "PCS", pct: 0 },
      { code: "MAT-SER-02", name: "Precision Hydraulic Servo Motor", qty: 0, uom: "PCS", pct: 0 },
      { code: "MAT-BAT-01", name: "Industrial Polymer Resin", qty: 0, uom: "KG", pct: 0 },
      { code: "MAT-BAT-02", name: "316L Stainless Steel Rod", qty: 0, uom: "MTR", pct: 0 },
    ];
  }, [occupiedBinSummaries, propMaterials]);

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
            <Package className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Material Stock Distribution
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Highest volume active warehouse materials
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-slate-400">Top 4 Items</span>
      </div>

      <div className="my-4 flex flex-col gap-3.5">
        {materials.map((mat) => (
          <div key={mat.code} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 truncate">
                <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                  {mat.code}
                </span>
                <span className="font-semibold text-slate-800 truncate">
                  {mat.name}
                </span>
              </div>
              <div className="flex items-center gap-1 font-bold text-slate-900 shrink-0">
                <span>{mat.qty}</span>
                <span className="text-[10px] text-slate-400 font-medium">
                  {mat.uom}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700 ease-out"
                style={{ width: `${mat.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span>Active Quant Materials</span>
        <span className="font-semibold text-emerald-600">Stock Verified</span>
      </div>
    </div>
  );
}

/**
 * 4. Operations Task Backlog Pipeline Chart (Status Bars)
 */
export function OperationsTaskBacklogChart({ tasks = [], putawayTasksCount = 0, className }) {
  const taskCategories = useMemo(() => {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    
    const countByType = (type) => {
      const filtered = safeTasks.filter((t) => (t?.task_type || "").toUpperCase() === type.toUpperCase());
      const open = filtered.filter((t) => (t?.status || "").toUpperCase() === "OPEN").length;
      const inProgress = filtered.filter((t) => ["IN_PROGRESS", "ACTIVE"].includes((t?.status || "").toUpperCase())).length;
      const done = filtered.filter((t) => ["COMPLETED", "DONE", "CLOSED"].includes((t?.status || "").toUpperCase())).length;
      return { open, inProgress, done };
    };

    const putawayStats = countByType("PUTAWAY");
    if (safeTasks.length === 0 && putawayTasksCount > 0) {
      putawayStats.open = putawayTasksCount;
    }
    const transferStats = countByType("TRANSFER");
    const labelStats = countByType("LABEL");

    return [
      { label: "Putaway Allocation", ...putawayStats },
      { label: "Bin Transfer Tasks", ...transferStats },
      { label: "Label Printing Queue", ...labelStats },
    ];
  }, [putawayTasksCount, tasks]);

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
              Operational Task Pipeline
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Task status breakdown by operational queue
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-bold">
          <span className="flex items-center gap-1 text-blue-600">
            <span className="size-2 rounded-full bg-blue-500" /> Open
          </span>
          <span className="flex items-center gap-1 text-amber-600">
            <span className="size-2 rounded-full bg-amber-500" /> Active
          </span>
          <span className="flex items-center gap-1 text-emerald-600">
            <span className="size-2 rounded-full bg-emerald-500" /> Done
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
                  {cat.open} open · {cat.done} completed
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

      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span>Task Queue Telemetry</span>
        <span className="font-semibold text-blue-600">Sync Active</span>
      </div>
    </div>
  );
}
