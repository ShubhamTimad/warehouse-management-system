import * as React from "react"
import type { LucideIcon } from "lucide-react"
import { Link } from "react-router-dom"

import {
  GAUGE,
  GAUGE_HEIGHT,
  GAUGE_INNER_TRACK_PATH,
  GAUGE_TRACK_PATH,
  GAUGE_WIDTH,
  gaugeArcs,
  type DashboardSlice,
} from "@/components/dashboard/dashboard-gauge-math"
import { cn } from "@/lib/utils"

export type { DashboardSlice }

export type DashboardMetric = {
  value: React.ReactNode
  label: string
  accent?: boolean
  /** Optional status color dot matching a gauge slice. */
  color?: string
  /** Optional slice name to sync hover highlight with the gauge. */
  sliceName?: string
}

export function DashboardSummaryBar({ children }: { children: React.ReactNode }) {
  const count = React.Children.count(children)
  return (
    <div
      className={cn(
        "grid shrink-0 gap-3.5 sm:gap-4",
        count <= 1 && "grid-cols-1",
        count === 2 && "grid-cols-1 sm:grid-cols-2",
        count === 3 && "grid-cols-1 sm:grid-cols-3",
        count === 4 && "grid-cols-2 xl:grid-cols-4",
        count >= 5 && "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5",
      )}
    >
      {children}
    </div>
  )
}

export function DashboardStripCard({
  title,
  value,
  aside,
  caption,
  accent,
  icon: Icon,
  progress,
  to,
}: {
  title: string
  value: React.ReactNode
  aside?: { text: React.ReactNode; tone?: "danger" | "success" | "muted" }
  caption?: string
  accent: string
  icon?: LucideIcon
  progress?: number
  to?: string
}) {
  const asideClass =
    aside?.tone === "danger"
      ? "text-status-danger"
      : aside?.tone === "success"
        ? "text-status-success"
        : "text-foreground/60"

  const clampedProgress =
    progress == null ? null : Math.max(0, Math.min(100, Math.round(progress)))

  const content = (
    <article
      className={cn(
        "group relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-border/80 bg-card px-4 py-4 shadow-[var(--app-shadow-surface)] transition-all duration-200",
        to && "hover:-translate-y-0.5 hover:border-border hover:shadow-[var(--app-shadow-elevated)]",
      )}
    >
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] opacity-85"
        style={{ backgroundColor: accent }}
        aria-hidden
      />

      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold tracking-wide text-foreground/65">
            {title}
          </p>
          <p className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[1.75rem] leading-none font-bold tabular-nums tracking-tight text-foreground">
              {value}
            </span>
            {aside ? (
              <span className={cn("text-xs font-medium tabular-nums", asideClass)}>
                {aside.text}
              </span>
            ) : null}
          </p>
        </div>

        {Icon ? (
          <div
            className="flex size-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105"
            style={{
              backgroundColor: `color-mix(in srgb, ${accent} 12%, transparent)`,
              color: accent,
            }}
            aria-hidden
          >
            <Icon className="size-4" />
          </div>
        ) : null}
      </div>

      {caption || clampedProgress != null ? (
        <div className="mt-3 space-y-2">
          {caption ? (
            <p className="truncate text-[11px] font-medium text-foreground/55">{caption}</p>
          ) : null}

          {clampedProgress != null ? (
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out"
                style={{ width: `${clampedProgress}%`, backgroundColor: accent }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  )

  if (to) {
    return (
      <Link
        to={to}
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {content}
      </Link>
    )
  }

  return content
}

function DashboardGauge({
  slices,
  centerLabel,
  centerCaption,
  hoveredSlice,
  onHoverSlice,
}: {
  slices: DashboardSlice[]
  centerLabel: React.ReactNode
  centerCaption: string
  hoveredSlice: string | null
  onHoverSlice: (name: string | null) => void
}) {
  const arcs = gaugeArcs(slices)
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0)
  const activeSlice = hoveredSlice ? slices.find((s) => s.name === hoveredSlice) : null
  const activeShare =
    activeSlice && total > 0 ? Math.round((Math.max(0, activeSlice.value) / total) * 100) : null

  const displayLabel = activeSlice && activeShare != null ? `${activeShare}%` : centerLabel
  const displayCaption = activeSlice ? activeSlice.name : centerCaption

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[14.5rem]">
        <svg
          viewBox={`0 0 ${GAUGE_WIDTH} ${GAUGE_HEIGHT}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={`${centerLabel} ${centerCaption}`}
        >
          <path
            d={GAUGE_INNER_TRACK_PATH}
            fill="none"
            stroke="var(--border)"
            strokeWidth={1.25}
            strokeDasharray="3 4"
            strokeLinecap="round"
            opacity={0.75}
          />
          <path
            d={GAUGE_TRACK_PATH}
            fill="none"
            stroke="var(--gauge-track)"
            strokeWidth={GAUGE.stroke}
            strokeLinecap="round"
          />
          {arcs.map((arc) => {
            const isDimmed = hoveredSlice != null && hoveredSlice !== arc.name
            const isActive = hoveredSlice === arc.name
            return (
              <path
                key={arc.name}
                d={arc.d}
                fill="none"
                stroke={arc.color}
                strokeWidth={isActive ? GAUGE.stroke + 2 : GAUGE.stroke}
                strokeLinecap="round"
                className="cursor-pointer transition-all duration-200"
                style={{ opacity: isDimmed ? 0.3 : 1 }}
                onMouseEnter={() => onHoverSlice(arc.name)}
                onMouseLeave={() => onHoverSlice(null)}
              />
            )
          })}
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-[6%] text-center">
          <p className="text-[1.875rem] leading-none font-bold tabular-nums tracking-tight text-foreground transition-all duration-150">
            {displayLabel}
          </p>
          <p className="mt-1.5 text-xs font-medium text-foreground/60">{displayCaption}</p>
        </div>
      </div>

      <ul className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
        {slices.map((slice) => {
          const isActive = hoveredSlice === slice.name
          const pct = total > 0 ? Math.round((Math.max(0, slice.value) / total) * 100) : 0
          return (
            <li key={slice.name}>
              <button
                type="button"
                onMouseEnter={() => onHoverSlice(slice.name)}
                onMouseLeave={() => onHoverSlice(null)}
                onFocus={() => onHoverSlice(slice.name)}
                onBlur={() => onHoverSlice(null)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "border-border bg-muted/70 text-foreground"
                    : "border-border/60 bg-muted/20 text-foreground/70 hover:bg-muted/45 hover:text-foreground",
                )}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden
                />
                <span>{slice.name}</span>
                <span className="tabular-nums text-foreground/50">{pct}%</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function DashboardInsightCard({
  title,
  icon: Icon,
  iconWrap,
  accentColor,
  to,
  metrics,
  slices,
  centerLabel,
  centerCaption,
}: {
  title: string
  icon: LucideIcon
  iconWrap?: string
  accentColor?: string
  to?: string
  metrics: DashboardMetric[]
  slices: DashboardSlice[]
  centerLabel: React.ReactNode
  centerCaption: string
}) {
  const [hoveredSlice, setHoveredSlice] = React.useState<string | null>(null)
  const badgeColor = accentColor ?? "var(--brand)"

  return (
    <section className="@container flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-[var(--app-shadow-surface)] transition-shadow duration-200 hover:shadow-[var(--app-shadow-elevated)]">
      <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-muted/15 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              !accentColor && iconWrap,
            )}
            style={
              accentColor
                ? {
                    backgroundColor: `color-mix(in srgb, ${badgeColor} 12%, transparent)`,
                    color: badgeColor,
                  }
                : undefined
            }
            aria-hidden
          >
            <Icon className="size-[1.125rem]" />
          </div>
          <h2 className="truncate text-[15px] leading-snug font-semibold tracking-tight text-foreground">
            {title}
          </h2>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 items-center gap-6 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <DashboardGauge
          slices={slices}
          centerLabel={centerLabel}
          centerCaption={centerCaption}
          hoveredSlice={hoveredSlice}
          onHoverSlice={setHoveredSlice}
        />

        <div className="flex flex-col gap-2.5">
          {metrics.map((metric) => {
            const isHighlighted = metric.sliceName != null && hoveredSlice === metric.sliceName
            const isTotalLink = Boolean(to && !metric.sliceName)
            const rowClass = cn(
              "flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors duration-150",
              isHighlighted
                ? "border-border bg-muted/55"
                : "border-border/60 bg-muted/20 hover:bg-muted/35",
              (metric.sliceName || isTotalLink) && "cursor-pointer",
              isTotalLink && "hover:border-border hover:bg-muted/45",
            )
            const inner = (
              <>
                <div className="flex min-w-0 items-center gap-2.5">
                  {metric.color ? (
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: metric.color }}
                      aria-hidden
                    />
                  ) : (
                    <span
                      className="size-2.5 shrink-0 rounded-full bg-foreground/20"
                      aria-hidden
                    />
                  )}
                  <span className="truncate text-xs font-medium text-foreground/70">
                    {metric.label}
                  </span>
                </div>

                <span
                  className={cn(
                    "shrink-0 text-lg leading-none font-bold tabular-nums tracking-tight",
                    metric.accent ? "text-status-danger" : "text-foreground",
                  )}
                >
                  {metric.value}
                </span>
              </>
            )

            if (isTotalLink && to) {
              return (
                <Link
                  key={metric.label}
                  to={to}
                  className={cn(
                    rowClass,
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  )}
                >
                  {inner}
                </Link>
              )
            }

            return (
              <div
                key={metric.label}
                onMouseEnter={() => metric.sliceName && setHoveredSlice(metric.sliceName)}
                onMouseLeave={() => metric.sliceName && setHoveredSlice(null)}
                className={rowClass}
              >
                {inner}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
