import * as React from "react"
import { ChevronsUpDown, X } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export type ColumnMultiSelectOption = {
  value: string
  label: string
}

export function splitFilterCsv(value: string | null | undefined): string[] {
  if (!value) return []
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
}

export function joinFilterCsv(values: string[]): string {
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))].join(",")
}

type Props = {
  values: string[]
  options: ColumnMultiSelectOption[]
  placeholder: string
  ariaLabel: string
  onChange: (values: string[]) => void
  className?: string
}

/** Compact multi-select for table column filter rows. */
export function ColumnMultiSelect({
  values,
  options,
  placeholder,
  ariaLabel,
  onChange,
  className,
}: Props) {
  const selected = React.useMemo(() => new Set(values), [values])
  const labels = options.filter((o) => selected.has(o.value)).map((o) => o.label)
  const summary =
    labels.length === 0
      ? placeholder
      : labels.length === 1
        ? labels[0]
        : `${labels.length} selected`

  function toggle(value: string, on: boolean) {
    const next = new Set(selected)
    if (on) next.add(value)
    else next.delete(value)
    onChange([...next])
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            "inline-flex h-8 w-full min-w-[7rem] items-center justify-between gap-1 rounded-md border border-border/80 bg-background px-2 text-left text-xs font-normal shadow-none outline-none transition-colors",
            "hover:bg-muted/30 focus-visible:border-primary/40 focus-visible:ring-1 focus-visible:ring-primary/20",
            labels.length === 0 ? "text-muted-foreground" : "text-foreground",
            className,
          )}
        >
          <span className="min-w-0 truncate">{summary}</span>
          <span className="flex shrink-0 items-center gap-0.5">
            {labels.length > 0 ? (
              <span
                role="button"
                tabIndex={-1}
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Clear ${ariaLabel}`}
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onChange([])
                }}
              >
                <X className="size-3" aria-hidden />
              </span>
            ) : null}
            <ChevronsUpDown className="size-3.5 text-muted-foreground" aria-hidden />
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="z-[80] max-h-64 min-w-[var(--radix-dropdown-menu-trigger-width)] w-[max(var(--radix-dropdown-menu-trigger-width),12rem)]"
      >
        {options.length === 0 ? (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">No Option</div>
        ) : (
          options.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={selected.has(option.value)}
              onCheckedChange={(on) => toggle(option.value, Boolean(on))}
              onSelect={(e) => e.preventDefault()}
              className="text-xs"
            >
              <span className="min-w-0 truncate">{option.label}</span>
            </DropdownMenuCheckboxItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
