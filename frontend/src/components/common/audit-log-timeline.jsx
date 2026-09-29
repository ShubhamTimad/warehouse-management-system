import React, { useState } from "react";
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
export function AuditLogTimeline({
  items = [],
  emptyText = "No audit logs recorded yet.",
  className,
  collapsedLimit = 4,
  collapsible = true,
  defaultCollapsed = true,
}) {
  const [isExpanded, setIsExpanded] = useState(!defaultCollapsed);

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
            className="h-8 w-full justify-center gap-1.5 border border-dashed border-border/80 text-xs font-medium text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary transition-colors"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="size-3.5" />
                <span>Show less</span>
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
