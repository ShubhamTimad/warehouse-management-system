import * as React from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const WEEKDAY_LABELS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseIsoDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDisplayDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function buildCalendarGrid(viewYear, viewMonth) {
  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  // Monday = 0, ..., Sunday = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);

  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
    );
    cells.push({
      iso: toIsoDate(cellDate),
      day: cellDate.getDate(),
      inMonth:
        cellDate.getFullYear() === viewYear && cellDate.getMonth() === viewMonth,
    });
  }
  return cells;
}

export function DateRangePicker({
  fromDate = "",
  toDate = "",
  onChange,
  maxDate,
  placeholder = "Select date range",
  className,
  showClearButton = false,
  align = "start",
  disabled = false,
}) {
  const [open, setOpen] = React.useState(false);
  const [draftStart, setDraftStart] = React.useState(null);
  const [hoverIso, setHoverIso] = React.useState(null);

  const effectiveMaxDate = React.useMemo(
    () => (maxDate === null ? "" : maxDate || toIsoDate(new Date())),
    [maxDate],
  );
  const initialAnchor = parseIsoDate(toDate || fromDate) || new Date();
  const [viewYear, setViewYear] = React.useState(initialAnchor.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(initialAnchor.getMonth());

  const maxParsed = parseIsoDate(effectiveMaxDate);
  const canGoNextMonth = !maxParsed
    || viewYear < maxParsed.getFullYear()
    || (viewYear === maxParsed.getFullYear() && viewMonth < maxParsed.getMonth());

  React.useEffect(() => {
    if (!open) {
      setDraftStart(null);
      setHoverIso(null);
      const anchor = parseIsoDate(toDate || fromDate) || new Date();
      setViewYear(anchor.getFullYear());
      setViewMonth(anchor.getMonth());
    }
  }, [open, fromDate, toDate]);

  const cells = React.useMemo(
    () => buildCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const activeRange = React.useMemo(() => {
    if (draftStart) {
      const endCandidate = hoverIso || draftStart;
      return draftStart <= endCandidate
        ? { start: draftStart, end: endCandidate }
        : { start: endCandidate, end: draftStart };
    }
    if (fromDate && toDate) {
      return fromDate <= toDate
        ? { start: fromDate, end: toDate }
        : { start: toDate, end: fromDate };
    }
    if (fromDate) return { start: fromDate, end: fromDate };
    if (toDate) return { start: toDate, end: toDate };
    return { start: "", end: "" };
  }, [draftStart, hoverIso, fromDate, toDate]);

  const displayLabel = React.useMemo(() => {
    if (fromDate && toDate) {
      return `${formatDisplayDate(fromDate)} - ${formatDisplayDate(toDate)}`;
    }
    if (fromDate) {
      return `${formatDisplayDate(fromDate)} - ...`;
    }
    if (toDate) {
      return `... - ${formatDisplayDate(toDate)}`;
    }
    return "";
  }, [fromDate, toDate]);

  const handleDayClick = (iso) => {
    if (disabled || (effectiveMaxDate && iso > effectiveMaxDate)) return;
    if (!draftStart) {
      setDraftStart(iso);
      setHoverIso(iso);
      return;
    }
    const [nextFrom, nextTo] = draftStart <= iso ? [draftStart, iso] : [iso, draftStart];
    setDraftStart(null);
    setHoverIso(null);
    onChange?.({ fromDate: nextFrom, toDate: nextTo });
    setOpen(false);
  };

  const handleClear = (event) => {
    event?.stopPropagation?.();
    if (disabled) return;
    setDraftStart(null);
    setHoverIso(null);
    onChange?.({ fromDate: "", toDate: "" });
  };

  const shiftMonth = (delta) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const hasValue = Boolean(fromDate || toDate);

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <PopoverPrimitive.Root open={open && !disabled} onOpenChange={value => setOpen(disabled ? false : value)}>
        <PopoverPrimitive.Trigger asChild>
          <button
            type="button"
            disabled={disabled}
            aria-label="Choose date range"
            className={cn(
              "flex h-8 min-w-[216px] cursor-pointer items-center justify-between gap-2 rounded-[6px] border bg-white px-2.5 text-left text-xs font-medium shadow-2xs transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              open
                ? "border-blue-500 ring-2 ring-blue-500/20"
                : "border-slate-200 hover:border-slate-300",
            )}
          >
            <span className={cn("tabular-nums", hasValue ? "text-black" : "text-slate-400")}>
              {displayLabel || placeholder}
            </span>
            <span className="flex items-center gap-1.5 text-slate-400">
              {hasValue && !disabled ? (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleClear}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleClear(e);
                    }
                  }}
                  title="Clear date range"
                  aria-label="Clear date range"
                  className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-3" />
                </span>
              ) : null}
              <Calendar className="size-3.5 text-slate-500" />
            </span>
          </button>
        </PopoverPrimitive.Trigger>

        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align={align}
            sideOffset={6}
            className="z-[110] w-[268px] rounded-[8px] border border-slate-200 bg-white p-3 shadow-lg outline-none"
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="flex size-7 cursor-pointer items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="text-xs font-bold text-slate-900">{monthTitle}</span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                disabled={!canGoNextMonth}
                aria-label="Next month"
                className="flex size-7 cursor-pointer items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>

            <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-slate-500">
              {WEEKDAY_LABELS.map((dayLabel) => (
                <span key={dayLabel} className="py-1">
                  {dayLabel}
                </span>
              ))}
            </div>

            <div
              className="grid grid-cols-7 gap-y-0.5 text-center"
              onMouseLeave={() => setHoverIso(null)}
            >
              {cells.map((cell) => {
                const { start, end } = activeRange;
                const isDisabled = Boolean(effectiveMaxDate && cell.iso > effectiveMaxDate);
                const isStart = Boolean(start && cell.iso === start);
                const isEnd = Boolean(end && cell.iso === end);
                const isInRange = Boolean(start && end && cell.iso > start && cell.iso < end);

                return (
                  <div
                    key={cell.iso}
                    className={cn(
                      "flex h-8 items-center justify-center",
                      isInRange && "bg-blue-50",
                      isStart && end && start !== end && "rounded-l-full bg-blue-50",
                      isEnd && start && start !== end && "rounded-r-full bg-blue-50",
                    )}
                  >
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handleDayClick(cell.iso)}
                      onMouseEnter={() => {
                        if (draftStart && !isDisabled) setHoverIso(cell.iso);
                      }}
                      className={cn(
                        "flex size-7 items-center justify-center rounded-full text-xs tabular-nums transition-colors",
                        isDisabled
                          ? "cursor-not-allowed text-slate-300"
                          : "cursor-pointer",
                        !isDisabled && !cell.inMonth && !isStart && !isEnd && "text-slate-300",
                        !isDisabled && cell.inMonth && !isStart && !isEnd && !isInRange && "text-slate-700 hover:bg-slate-100",
                        !isDisabled && isInRange && !isStart && !isEnd && "font-medium text-blue-900 hover:bg-blue-100",
                        (isStart || isEnd) && "bg-blue-600 font-bold text-white shadow-2xs",
                      )}
                    >
                      {cell.day}
                    </button>
                  </div>
                );
              })}
            </div>

            {draftStart ? (
              <p className="mt-2 text-center text-[10px] font-medium text-slate-500">
                Select end date ({formatDisplayDate(draftStart)} - ...)
              </p>
            ) : null}
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>

      {showClearButton ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleClear}
          disabled={!hasValue}
          className="h-8 rounded-lg border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Clear
        </Button>
      ) : null}
    </div>
  );
}
