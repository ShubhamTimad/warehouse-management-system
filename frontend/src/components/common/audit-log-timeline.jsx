import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * Reusable Audit Log Timeline component.
 * Features a continuous left timeline rail, matching application primary brand color,
 * bold event title, right-aligned timestamp, and clean key-value / description lines.
 *
 * Supports collapsible view: defaults to collapsed showing 4 records, with a toggle to view all.
 *
 * @param {Array} items - Array of audit log items:
 *   - id: string | number
 *   - title: string (bold event name, e.g. "Status Changed", "Stock Picked")
 *   - display_time | timestamp | time: string (e.g. "09-11-2026 16:56:39")
 *   - actor_name | by: string (optional, e.g. "Super Admin")
 *   - description | details: string (optional detail line)
 *   - fields: Array<{ label: string, value: string | React.ReactNode, from?: string, to?: string }>
 *   - status | badge_text: string (optional)
 * @param {string} emptyText - Text to display when no records exist
 * @param {string} className - Optional container className
 * @param {number} collapsedLimit - Maximum records to show when collapsed (default 4)
 * @param {boolean} collapsible - Whether collapse/expand is enabled (default true)
 * @param {boolean} defaultCollapsed - Whether it starts collapsed (default true)
 */
/**
 * Sort chronological audit events newest-first using raw timestamps,
 * breaking equal-timestamp ties in reverse insertion order.
 */
export function sortAuditEventsNewestFirst(events = []) {
  if (!Array.isArray(events) || events.length <= 1) {
    return Array.isArray(events) ? events : [];
  }

  return events
    .map((item, idx) => {
      const rawTime =
        item?.sortTime || item?.timestamp || item?.created_at || item?.time || 0;
      const parsedTime =
        typeof rawTime === "number" ? rawTime : Date.parse(rawTime);
      return {
        item,
        idx,
        parsedTime: Number.isFinite(parsedTime) ? parsedTime : 0,
      };
    })
    .sort((left, right) => {
      if (right.parsedTime !== left.parsedTime) {
        return right.parsedTime - left.parsedTime;
      }
      return right.idx - left.idx;
    })
    .map((entry) => entry.item);
}

export function AuditLogTimeline({
  items = [],
  emptyText = "No audit logs recorded yet.",
  className,
  collapsedLimit = 4,
  collapsible = true,
  defaultCollapsed = true,
}) {
  const [isExpanded, setIsExpanded] = useState(!defaultCollapsed);

  // Reset to collapsed state whenever a different list of items is provided
  useEffect(() => {
    setIsExpanded(!defaultCollapsed);
  }, [items, defaultCollapsed]);

  if (!items || items.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-muted-foreground">
        {emptyText}
      </div>
    );
  }

  const shouldCollapse = collapsible && items.length > collapsedLimit && !isExpanded;
  const displayedItems = shouldCollapse ? items.slice(0, collapsedLimit) : items;
  const hiddenCount = items.length - collapsedLimit;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Top summary & quick collapse toggle bar when more than collapsedLimit records exist */}
      {collapsible && items.length > collapsedLimit ? (
        <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">
          <span className="font-medium">
            {isExpanded
              ? `Showing all ${items.length} audit records`
              : `Showing first ${collapsedLimit} of ${items.length} audit records`}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="h-6 gap-1 px-2 text-xs font-semibold text-primary hover:bg-primary/10 hover:text-primary cursor-pointer"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="size-3.5" />
                <span>Collapse</span>
              </>
            ) : (
              <>
                <ChevronDown className="size-3.5" />
                <span>View all ({items.length})</span>
              </>
            )}
          </Button>
        </div>
      ) : null}

      <div className="relative pl-6 space-y-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-[2px] before:bg-primary/30 dark:before:bg-primary/40">
        {displayedItems.map((item, idx) => {
          const title = item.title || item.action || "Activity Log";
          const time = item.display_time || item.timestamp || item.created_at || item.time || "";
          const actor = item.actor_name || item.by || item.user_name || item.user;
          const details = item.description || item.details || item.remarks;
          const fields = item.fields || [];

          return (
            <div key={item.id || idx} className="relative group">
              {/* Timeline bullet dot in application primary color */}
              <div className="absolute -left-6 top-1 flex size-4 items-center justify-center">
                <span className="size-2.5 rounded-full bg-primary ring-4 ring-primary/15 transition-transform duration-200 group-hover:scale-125" />
              </div>

              {/* Content container */}
              <div className="space-y-1 text-xs">
                {/* Header: Title on left, Timestamp on right */}
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-bold text-foreground tracking-tight">
                    {title}
                  </h4>
                  {time ? (
                    <span className="text-xs font-mono text-muted-foreground whitespace-nowrap">
                      {time}
                    </span>
                  ) : null}
                </div>

                {/* Explicit fields (like Status: A -> B, Bin: C -> D) */}
                {fields && fields.length > 0 ? (
                  <div className="space-y-0.5 pt-0.5">
                    {fields.map((f, fIdx) => (
                      <div key={fIdx} className="text-muted-foreground">
                        <span className="font-semibold text-foreground/90">{f.label}:</span>{" "}
                        {f.from || f.to ? (
                          <span>
                            {f.from ? <span className="line-through text-muted-foreground/75 mr-1">{f.from}</span> : null}
                            <span className="text-primary font-semibold font-mono">→ {f.to}</span>
                          </span>
                        ) : (
                          <span className="font-medium text-foreground">{f.value}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Details / Description text */}
                {details ? (
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground/80">Details:</span>{" "}
                    <span>{details}</span>
                  </div>
                ) : null}

                {/* By / Actor info */}
                {actor ? (
                  <div className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground/80">By:</span>{" "}
                    <span className="font-medium text-foreground">{actor}</span>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {collapsible && items.length > collapsedLimit ? (
        <div className="pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="h-8 w-full justify-center gap-1.5 rounded-lg border border-dashed border-border/80 bg-muted/20 text-xs font-semibold text-muted-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-all cursor-pointer"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="size-3.5" />
                <span>Collapse to {collapsedLimit} records</span>
              </>
            ) : (
              <>
                <ChevronDown className="size-3.5" />
                <span>
                  Show all {items.length} records (+{hiddenCount} more)
                </span>
              </>
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default AuditLogTimeline;
