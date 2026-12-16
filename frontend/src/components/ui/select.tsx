import * as React from "react"
import { Select as SelectPrimitive } from "radix-ui"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { cn } from "@/lib/utils"

function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />
}

function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm shadow-sm transition-colors outline-none",
        "focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "data-placeholder:text-muted-foreground",
        "[&>span]:line-clamp-1 [&>span]:min-w-0 [&>span]:text-left",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  position = "popper",
  visibleOptionCount,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content> & { visibleOptionCount?: number }) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position={position}
        className={cn(
          "relative z-[100] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md",
          "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
          "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          "data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1",
          position === "popper" &&
            "data-[side=bottom]:translate-y-1 data-[side=top]:-translate-y-1",
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport
          className="max-h-72 w-full min-w-[var(--radix-select-trigger-width)] scroll-my-1 p-1"
          style={visibleOptionCount ? { maxHeight: `min(${visibleOptionCount * 32 + 8}px, var(--radix-select-content-available-height))` } : undefined}
        >
          {children}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-none select-none",
        "focus:bg-accent focus:text-accent-foreground",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <span className="absolute right-2 flex size-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="size-4" aria-hidden />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}

const EMPTY_OPTION_VALUE = "__APP_SELECT_EMPTY__"

type ParsedOption = {
  value: string
  label: React.ReactNode
  disabled?: boolean
}

function collectOptions(children: React.ReactNode, out: ParsedOption[]) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    if (child.type === React.Fragment) {
      collectOptions((child.props as { children?: React.ReactNode }).children, out)
      return
    }
    if (child.type === "option") {
      const props = child.props as React.OptionHTMLAttributes<HTMLOptionElement>
      const rawVal = props.value !== undefined ? String(props.value) : String(props.children ?? "")
      out.push({
        value: rawVal,
        label: props.children,
        disabled: props.disabled,
      })
    }
  })
}

/**
 * Drop-in unified Select dropdown (Radix Select UI) that accepts standard `<option>` children
 * and `value`/`onChange`, ensuring zero browser-default `<select>` UI anywhere in the app.
 */
function AppSelect({
  value,
  onChange,
  onValueChange,
  disabled,
  required,
  id,
  className,
  placeholder,
  visibleOptionCount,
  children,
}: {
  visibleOptionCount?: number
  value?: string | number | null
  onChange?: (event: { target: { value: string } }) => void
  onValueChange?: (value: string) => void
  disabled?: boolean
  required?: boolean
  id?: string
  className?: string
  placeholder?: string
  children?: React.ReactNode
}) {
  const options: ParsedOption[] = []
  collectOptions(children, options)
  const hasEmptyOption = options.some((opt) => opt.value === "")
  const strValue = value === undefined || value === null ? "" : String(value)
  const radixValue =
    strValue === "" ? (hasEmptyOption ? EMPTY_OPTION_VALUE : undefined) : strValue

  return (
    <Select
      value={radixValue}
      onValueChange={(next) => {
        const actual = next === EMPTY_OPTION_VALUE ? "" : next
        onValueChange?.(actual)
        onChange?.({ target: { value: actual } })
      }}
      disabled={disabled}
      required={required}
    >
      <SelectTrigger id={id} className={className} data-placeholder-hint={strValue === "" ? "true" : undefined}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent visibleOptionCount={visibleOptionCount}>
        {options.map((opt, idx) => (
          <SelectItem
            key={`${opt.value}-${idx}`}
            value={opt.value === "" ? EMPTY_OPTION_VALUE : opt.value}
            disabled={opt.disabled}
            className={visibleOptionCount ? "h-8 py-0" : undefined}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export { AppSelect, Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
