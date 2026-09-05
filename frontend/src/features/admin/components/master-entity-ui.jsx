import { AlertCircle, Plus, Search } from "lucide-react";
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
  filters = null,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
      {filters}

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
        {filteredCount === totalCount
          ? `${totalCount} records`
          : `${filteredCount} / ${totalCount}`}
      </span>
      <Button type="button" size="sm" className="h-9" onClick={onCreate}>
        <Plus className="size-4" aria-hidden />
        {createLabel}
      </Button>
    </div>
  );
}

const dialogSizeClass = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export function MasterEntityHeader({ title, description, actions }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export function MasterEntitySection({ title, description, children, className }) {
  return (
    <section className={cn("space-y-4", className)}>
      {(title || description) && (
        <div className="space-y-1">
          {title ? (
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          ) : null}
          {description ? (
            <p className="text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
      )}
      {children}
    </section>
  );
}

export function MasterDialogSection({
  title,
  description,
  children,
  className,
}) {
  return (
    <section
      className={cn(
        "space-y-4 border-t border-border/60 pt-5 first:border-t-0 first:pt-0",
        className,
      )}
    >
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        {description ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function MasterDialogForm({ children, className }) {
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
  error,
  onSubmit,
  onCancel,
}) {
  const errorText =
    typeof error === "string"
      ? error
      : error?.type === "error" || !error?.type
        ? error?.text ?? error?.message
        : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden rounded-xl border border-border/80 bg-card p-0 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.18)]",
          dialogSizeClass[size],
        )}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.();
          }}
        >
          <DialogHeader className="space-y-1.5 px-6 pt-6 pb-0 pr-12">
            <DialogTitle className="text-base font-semibold tracking-tight">
              {title}
            </DialogTitle>
            {description ? (
              <DialogDescription className="text-sm leading-relaxed text-foreground/70">
                {description}
              </DialogDescription>
            ) : null}
          </DialogHeader>

          <div className="max-h-[min(70vh,36rem)] overflow-y-auto px-6 py-6 space-y-4">
            {errorText ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs font-medium text-red-600 dark:text-red-400">
                <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden />
                <span>{errorText}</span>
              </div>
            ) : null}
            {children}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-border/50 px-6 py-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
