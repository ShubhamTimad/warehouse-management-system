import * as React from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MobileNavDrawer({
  open,
  onOpenChange,
  children,
  header,
  footer,
  className,
  ariaLabel = "Navigation menu",
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <aside
      role="dialog"
      aria-label={ariaLabel}
      className={cn(
        "relative flex h-full w-[260px] max-w-[80vw] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-md transition-all duration-200 lg:hidden",
        className,
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-3 bg-sidebar">
        <div className="min-w-0 flex-1">{header}</div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Close navigation menu"
          onClick={() => onOpenChange(false)}
        >
          <X className="size-4" aria-hidden />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {children}
      </div>
      {footer ? (
        <div className="mt-auto shrink-0 border-t border-sidebar-border bg-sidebar">
          {footer}
        </div>
      ) : null}
    </aside>
  );
}
