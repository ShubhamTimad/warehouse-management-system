import { cn } from "@/lib/utils";

const TIMAD_LOGO_SRC = "/timad-logo.png";

type AppBrandMarkProps = {
  className?: string;
  collapsed?: boolean;
  showSubtitle?: boolean;
  size?: "sm" | "md" | "lg";
  onDark?: boolean;
};

const logoHeights = {
  sm: "h-8",
  md: "h-10",
  lg: "h-12",
} as const;

export function AppBrandMark({
  className,
  collapsed = false,
  showSubtitle = false,
  size = "md",
  onDark = false,
}: AppBrandMarkProps) {
  const logo = (
    <img
      src={TIMAD_LOGO_SRC}
      alt="TIMAD — Lets Make IT Simple"
      className={cn(
        "w-auto max-w-full object-contain object-left",
        logoHeights[size],
        collapsed && "max-w-9",
      )}
    />
  );

  const logoFrame = onDark ? (
    <div className="inline-flex shrink-0 items-center rounded-lg bg-white px-2.5 py-1.5 shadow-sm">{logo}</div>
  ) : (
    logo
  );

  if (collapsed) {
    return <div className={className}>{logoFrame}</div>;
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      {logoFrame}
      {showSubtitle ? (
        <div className="min-w-0 leading-tight">
          <p className={cn("truncate text-sm font-semibold", onDark ? "text-white" : "text-foreground")}>
            Warehouse Management
          </p>
          <p className={cn("truncate text-xs", onDark ? "text-white/65" : "text-muted-foreground")}>
            Enterprise workspace
          </p>
        </div>
      ) : null}
    </div>
  );
}
