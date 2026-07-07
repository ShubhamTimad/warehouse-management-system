import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, PanelRightClose, PanelRightOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type WorkspaceSplitPanelProps = {
  main: ReactNode;
  panel: ReactNode;
  panelLabel?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

export function WorkspaceSplitPanel({
  main,
  panel,
  panelLabel = "Details",
  defaultOpen = true,
  open,
  onOpenChange,
  className,
}: WorkspaceSplitPanelProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open ?? internalOpen;

  function setOpen(next: boolean) {
    if (onOpenChange) {
      onOpenChange(next);
      return;
    }
    setInternalOpen(next);
  }

  return (
    <div
      className={cn(
        "relative flex min-h-[18rem] overflow-hidden rounded-[var(--app-radius-surface)] border border-border/70 bg-card shadow-[var(--app-shadow-surface)]",
        className,
      )}
    >
      <div className="min-w-0 flex-1 overflow-auto">{main}</div>

      <aside
        className={cn(
          "relative shrink-0 border-l border-border/70 bg-card transition-[width] duration-300 ease-in-out",
          isOpen ? "w-[min(100%,20rem)] xl:w-[22rem]" : "w-11",
        )}
      >
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="absolute top-3 -left-4 z-10 hidden size-8 rounded-full bg-background shadow-sm lg:inline-flex"
          onClick={() => setOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label={isOpen ? `Collapse ${panelLabel.toLowerCase()} panel` : `Expand ${panelLabel.toLowerCase()} panel`}
        >
          {isOpen ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-2 right-2 z-10 lg:hidden"
          onClick={() => setOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label={isOpen ? `Collapse ${panelLabel.toLowerCase()} panel` : `Expand ${panelLabel.toLowerCase()} panel`}
        >
          {isOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
        </Button>

        {isOpen ? (
          <div className="detail-drawer h-full overflow-y-auto border-0 shadow-none">{panel}</div>
        ) : (
          <div className="flex h-full items-center justify-center px-1 py-12">
            <span className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase [writing-mode:vertical-rl]">
              {panelLabel}
            </span>
          </div>
        )}
      </aside>
    </div>
  );
}
