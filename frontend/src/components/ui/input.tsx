import * as React from "react"

import { toTitleCase } from "@/lib/title-case"
import { cn } from "@/lib/utils"

const PICKER_TYPES = new Set(["date", "datetime-local", "month", "week", "time"])

function Input({ className, type, onClick, onChange, max, pastDatesOnly = false, placeholder, ...props }: React.ComponentProps<"input"> & { pastDatesOnly?: boolean }) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const dateMax = type === "date" && pastDatesOnly ? (max && String(max) < today ? max : today) : max;
  const formattedPlaceholder =
    typeof placeholder === "string" && placeholder.trim()
      ? toTitleCase(placeholder)
      : placeholder
  return (
    <input
      type={type}
      placeholder={formattedPlaceholder}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-primary/50 focus-visible:ring-3 focus-visible:ring-primary/15 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted/40 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        type && PICKER_TYPES.has(type) && "cursor-pointer",
        className,
      )}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        if (!type || !PICKER_TYPES.has(type)) return
        const el = e.currentTarget
        if (el.disabled || el.readOnly) return
        try {
          el.showPicker?.()
        } catch {
          // Unsupported browser, or picker already open from the calendar icon.
        }
      }}
      {...props}
      max={dateMax}
      onChange={(event) => {
        if (type === "date" && pastDatesOnly && event.target.value && event.target.value > String(dateMax)) {
          event.target.value = String(props.value ?? "");
          return;
        }
        onChange?.(event);
      }}
    />
  )
}

export { Input }
