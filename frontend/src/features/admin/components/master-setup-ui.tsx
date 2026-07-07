import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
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

export type MasterSelectOption = {
  value: string;
  label: string;
};

export function MasterFieldSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select option",
  disabled = false,
  showLabelOnly = false,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: MasterSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  showLabelOnly?: boolean;
}) {
  const selected = options.find((option) => option.value === value);

  const triggerLabel = selected
    ? showLabelOnly
      ? selected.label
      : selected.value
        ? `${selected.value} · ${selected.label}`
        : selected.label
    : placeholder;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            masterInputClass,
            "h-9 w-full justify-between px-3 font-normal hover:bg-background",
            !selected && "text-muted-foreground",
          )}
        >
          <span className="truncate">{triggerLabel}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground/70" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-72 w-[var(--radix-dropdown-menu-trigger-width)] min-w-[14rem] p-1.5"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem
              key={option.value || "__empty__"}
              value={option.value}
              className="cursor-pointer rounded-md py-2 pl-2 pr-8"
            >
              <div className="min-w-0">
                {showLabelOnly ? (
                  <>
                    <span className="font-medium text-foreground">{option.label}</span>
                    <span className="mt-0.5 block font-mono text-xs text-muted-foreground">{option.value}</span>
                  </>
                ) : (
                  <>
                    <span className="font-medium text-foreground">{option.value || "—"}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{option.label}</span>
                  </>
                )}
              </div>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MasterFormGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("grid gap-4 md:grid-cols-2", className)}>{children}</div>;
}

export function MasterField({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("grid gap-1.5", className)}>
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

export function MasterFormActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">{children}</div>;
}

export function MasterStepCard({
  step,
  title,
  children,
}: {
  step: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-4 shadow-[var(--app-shadow-surface)]">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
          {step}
        </span>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
