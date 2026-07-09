import type { ReactNode } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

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

export function MasterCreateDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  submitLabel,
  submitting,
  onSubmit,
  onClear,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  submitLabel: string;
  submitting: boolean;
  onSubmit: () => void;
  onClear: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border/60 px-6 py-5">
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="space-y-4 px-6 py-5">{children}</div>
        <DialogFooter className="border-t border-border/60 px-6 py-4">
          <Button type="button" variant="outline" onClick={onClear} disabled={submitting}>
            Clear
          </Button>
          <Button type="button" onClick={onSubmit} disabled={submitting}>
            {submitting ? "Saving..." : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
