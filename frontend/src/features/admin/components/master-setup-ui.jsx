import { useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const masterInputClass =
  "flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors outline-none focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15";

export const masterSelectClass =
  "flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors outline-none focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15";

export function MasterFieldSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select option",
  disabled = false,
  showLabelOnly = false,
  showValueOnly = false,
  searchPlaceholder = "Type code or name to filter...",
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const selected = options.find((option) => option.value === value);

  const triggerLabel = selected
    ? showValueOnly
      ? selected.value
      : showLabelOnly
        ? selected.label
        : selected.value && selected.label && selected.value !== selected.label
          ? `${selected.value} · ${selected.label}`
          : selected.label
    : placeholder;

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(
      (opt) =>
        String(opt.value || "").toLowerCase().includes(q) ||
        String(opt.label || "").toLowerCase().includes(q),
    );
  }, [options, searchQuery]);

  const showSearch = options.length >= 3;

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (!open) setSearchQuery("");
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            masterInputClass,
            "h-9 w-full justify-between px-3 font-normal hover:bg-background min-w-0",
            !selected && "text-muted-foreground",
          )}
        >
          <span className="truncate text-left min-w-0 mr-2 flex-1">
            {triggerLabel}
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-muted-foreground/70"
            aria-hidden
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-72 w-[var(--radix-dropdown-menu-trigger-width)] min-w-[14rem] p-1.5 overflow-hidden flex flex-col"
      >
        {showSearch ? (
          <div className="flex items-center border-b border-border/60 px-2 pb-2 pt-1 mb-1 shrink-0">
            <Search className="size-3.5 shrink-0 text-muted-foreground mr-2" aria-hidden />
            <input
              type="text"
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              autoFocus
            />
            {searchQuery ? (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground text-xs ml-1 shrink-0 p-0.5"
                onClick={(e) => {
                  e.stopPropagation();
                  setSearchQuery("");
                }}
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="overflow-y-auto max-h-56">
          {filteredOptions.length === 0 ? (
            <p className="p-3 text-center text-xs text-muted-foreground">
              No matching options
            </p>
          ) : (
            <DropdownMenuRadioGroup
              value={value}
              onValueChange={(val) => {
                onValueChange(val);
                setSearchQuery("");
              }}
            >
              {filteredOptions.map((option) => (
                <DropdownMenuRadioItem
                  key={option.value || "__empty__"}
                  value={option.value}
                  className="cursor-pointer rounded-md py-2 pl-2 pr-8"
                >
                  <div className="min-w-0">
                    {showLabelOnly ? (
                      <>
                        <span className="font-medium text-foreground">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                          {option.value}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-medium text-foreground">
                          {option.value || "—"}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {option.label}
                        </span>
                      </>
                    )}
                  </div>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MasterFormGrid({ children, className }) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-2", className)}>{children}</div>
  );
}

export function MasterField({ label, required = false, labelSuffix = null, children, className }) {
  return (
    <label className={cn("grid min-w-0 grid-cols-1 gap-2", className)}>
      <span className="text-sm font-medium text-foreground">
        {label}
        {required ? <span className="ml-1 text-destructive font-bold">*</span> : null}
        {labelSuffix ? <span className="ml-2 inline-flex align-middle">{labelSuffix}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function MasterFormActions({ children }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
      {children}
    </div>
  );
}

export function MasterStepCard({ step, title, action, children }) {
  return (
    <section className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-4 shadow-[var(--app-shadow-surface)]">
      <div className="mb-4 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
            {step}
          </span>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        </div>
        {action ? <div>{action}</div> : null}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
