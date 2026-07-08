import { cn } from "@/lib/utils";

type AppBrandMarkProps = {
  className?: string;
  collapsed?: boolean;
  showSubtitle?: boolean;
  size?: "sm" | "md" | "lg";
  onDark?: boolean;
};

const markSizes = {
  sm: "size-8 text-[10px]",
  md: "size-9 text-[11px]",
  lg: "size-11 text-xs",
} as const;

export function AppBrandMark({
  className,
  collapsed = false,
  showSubtitle = true,
  size = "md",
  onDark = false,
}: AppBrandMarkProps) {
  const mark = (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg bg-primary font-extrabold tracking-widest text-primary-foreground shadow-sm",
        markSizes[size],
      )}
    >
      WM
    </div>
  );

  if (collapsed) {
    return <div className={className}>{mark}</div>;
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      {mark}
      {showSubtitle ? (
        <div className="min-w-0 leading-tight">
          <p className={cn("truncate text-sm font-semibold", onDark ? "text-white" : "text-foreground")}>
            WMSD
          </p>
          <p className={cn("truncate text-xs", onDark ? "text-white/65" : "text-muted-foreground")}>
            Warehouse Management
          </p>
        </div>
      ) : null}
    </div>
  );
}
