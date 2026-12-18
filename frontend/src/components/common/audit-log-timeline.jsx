import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { toTitleCase } from "@/lib/title-case";
import { Button } from "@/components/ui/button";
import { compactAuditText } from "./audit-event-text";

function AuditEventDetails({ details, fields, children }) {
  const [expanded, setExpanded] = useState(false);
  const longContent = fields.length > 2 ||
    (typeof details === "string" && details.length > 120) ||
    fields.some(field => typeof field.value === "string" && field.value.length > 120);
  if (!longContent) return children;
  return (
    <div className="text-xs">
      {expanded ? (
        <div className="max-h-40 overflow-y-auto break-words whitespace-pre-wrap space-y-1">{children}</div>
      ) : (
        <span className="text-muted-foreground">
          {typeof details === "string" && details ? `${details.slice(0, 120).trimEnd()}… ` : `${fields.length} details `}
        </span>
      )}
      <button type="button" className="text-primary hover:underline" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>
        {expanded ? "Hide" : "More"}
      </button>
    </div>
  );
}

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

function format12HourTime(hours24, minutes) {
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${String(minutes).padStart(2, "0")} ${period}`;
}

/**
 * Split an audit item's timestamp into stacked Date and Time (`h:mm AM/PM`) lines.
 */
function splitAuditDateAndTime(item) {
  const raw = item?.sortTime || item?.timestamp || item?.created_at || item?.time;
  if (raw) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      const day = String(parsed.getDate()).padStart(2, "0");
      const month = String(parsed.getMonth() + 1).padStart(2, "0");
      const year = parsed.getFullYear();
      return {
        dateLine: `${day}/${month}/${year}`,
        timeLine: format12HourTime(parsed.getHours(), parsed.getMinutes()),
      };
    }
  }

  const display = String(item?.display_time || "").trim();
  if (!display || display === "—") {
    return { dateLine: "—", timeLine: "" };
  }

  if (display.includes("\n")) {
    const [d = "", t = ""] = display.split("\n").map((s) => s.trim());
    return { dateLine: d || display, timeLine: t };
  }

  const match = display.match(
    /^(\d{2}[/-]\d{2}[/-]\d{2,4})(?:[,\s]+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?)?$/i,
  );
  if (match) {
    const dateLine = match[1];
    if (match[2] != null && match[3] != null) {
      if (match[4]) {
        return {
          dateLine,
          timeLine: `${Number(match[2])}:${match[3]} ${match[4].toUpperCase()}`,
        };
      }
      return {
        dateLine,
        timeLine: format12HourTime(Number(match[2]), Number(match[3])),
      };
    }
    return { dateLine, timeLine: "" };
  }

  return { dateLine: display, timeLine: "" };
}

export function AuditLogTimeline({
  items = [],
  emptyText = "No Data Found",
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
    <div className={cn("space-y-3", className)}>
      <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-card">
            <tr className="border-b border-border/70">
              <th className="w-28 sm:w-36 py-2.5 pr-4 text-xs font-semibold text-foreground/80">
                Date / Time
              </th>
              <th className="w-32 sm:w-44 py-2.5 pr-4 text-xs font-semibold text-foreground/80">
                User
              </th>
              <th className="py-2.5 text-xs font-semibold text-foreground/80">
                Event
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {displayedItems.map((item, idx) => {
              const title = compactAuditText(item.title || item.action || "Activity Log");
              const { dateLine, timeLine } = splitAuditDateAndTime(item);
              const actor = item.actor_name || item.by || item.user_name || item.user || "System";
              const details = compactAuditText(item.description || item.details || item.remarks);
              const fields = (item.fields || []).map(field => ({ ...field, value: compactAuditText(field.value) }));

              return (
                <tr key={item.id || idx} className="align-top transition-colors hover:bg-muted/20">
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <div className="text-xs font-medium text-foreground tabular-nums">
                      {dateLine}
                    </div>
                    {timeLine ? (
                      <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                        {timeLine}
                      </div>
                    ) : null}
                  </td>

                  <td className="py-3 pr-4 text-xs sm:text-sm font-medium text-foreground">
                    {actor}
                  </td>

                  <td className="py-3 space-y-1 break-words [overflow-wrap:anywhere]">
                    <div className="text-xs sm:text-sm font-semibold text-foreground">
                      {typeof title === "string" ? toTitleCase(title) : title}
                    </div>

                    <AuditEventDetails key={item.id || idx} details={details} fields={fields}>
                    {fields && fields.length > 0 ? (
                      <div className="space-y-0.5 text-xs text-muted-foreground">
                        {fields.map((f, fIdx) => (
                          <div key={fIdx}>
                            <span className="font-semibold text-foreground/85">
                              {typeof f.label === "string" ? toTitleCase(f.label) : f.label}:
                            </span>{" "}
                            {f.from || f.to ? (
                              <span>
                                {f.from ? (
                                  <span className="line-through text-muted-foreground/75 mr-1">
                                    {f.from}
                                  </span>
                                ) : null}
                                <span className="font-medium text-foreground">→ {f.to}</span>
                              </span>
                            ) : (
                              <span className="text-foreground/90">{f.value}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {details ? (
                      <div className="text-xs text-muted-foreground leading-relaxed">
                        {details}
                      </div>
                    ) : null}
                    </AuditEventDetails>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
                <span>Collapse to {collapsedLimit} Record</span>
              </>
            ) : (
              <>
                <ChevronDown className="size-3.5" />
                <span>
                  Show All {items.length} Record (+{hiddenCount} More)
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
