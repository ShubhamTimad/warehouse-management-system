import type { ReactNode } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function MasterEntityToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  filteredCount,
  totalCount,
  createLabel,
  onCreate,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  filteredCount: number;
  totalCount: number;
  createLabel: string;
  onCreate: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
      <div className="relative min-w-[14rem] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
          aria-hidden
        />
        <Input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={searchPlaceholder}
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {filteredCount === totalCount ? `${totalCount} records` : `${filteredCount} / ${totalCount}`}
      </span>
      <Button type="button" size="sm" className="h-9" onClick={onCreate}>
        <Plus className="size-4" aria-hidden />
        {createLabel}
      </Button>
    </div>
  );
}

const dialogSizeClass = {
  sm: "sm:max-w-[26rem]",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-3xl",
} as const;

export type MasterDialogSize = keyof typeof dialogSizeClass;

export function MasterDialogSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-4 border-t border-border/60 pt-5 first:border-t-0 first:pt-0", className)}>
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        {description ? <p className="text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function MasterDialogForm({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("space-y-5", className)}>{children}</div>;
}

export function MasterCreateDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  submitLabel,
  submitting,
  size = "md",
  onSubmit,
  onCancel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  submitLabel: string;
  submitting: boolean;
  size?: MasterDialogSize;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden rounded-xl border border-border/80 bg-card p-0 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.18)]",
          dialogSizeClass[size],
        )}
      >
        <DialogHeader className="space-y-1.5 px-6 pt-6 pb-0 pr-12">
          <DialogTitle className="text-base font-semibold tracking-tight">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-sm leading-relaxed text-foreground/70">
              {description}
            </DialogDescription>
          ) : null}
        </DialogHeader>

        <div className="max-h-[min(70vh,36rem)] overflow-y-auto px-6 py-6">{children}</div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/50 px-6 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button type="button" onClick={onSubmit} disabled={submitting}>
            {submitting ? "Saving..." : submitLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
