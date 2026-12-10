import { cn } from "@/lib/utils";

const TIMAD_LOGO_SRC = "/timad-logo.png";

const logoHeights = {
  sm: "h-7 w-auto shrink-0",
  md: "h-9.5 w-auto shrink-0",
  lg: "h-12 w-auto shrink-0",
};

export function AppBrandMark({
  className,
  collapsed = false,
  showSubtitle = false,
  size = "md",
  onDark = false,
}) {
  const logo = (
    <img
      src={TIMAD_LOGO_SRC}
      alt="TiMAD — Lets Make IT Simple"
      className={cn(
        "w-auto shrink-0 object-contain object-left pointer-events-none select-none",
        logoHeights[size],
        collapsed && "h-8 max-w-9",
      )}
    />
  );

  const logoFrame = onDark ? (
    <div className="inline-flex shrink-0 items-center rounded-lg bg-white px-2.5 py-1.5 shadow-sm">
      {logo}
    </div>
  ) : (
    logo
  );

  if (collapsed) {
    return <div className={className}>{logoFrame}</div>;
  }

  return (
  <div
    className={cn(
      "flex w-full min-w-0 items-center justify-start gap-3",
      className
    )}
  >
    {logoFrame}
    {showSubtitle ? (
      <div className="min-w-0 leading-tight">
        <p
          className={cn(
            "truncate text-sm font-semibold",
            onDark ? "text-white" : "text-foreground",
          )}
        >
          Warehouse Management
        </p>
        <p
          className={cn(
            "truncate text-xs",
            onDark ? "text-white/65" : "text-muted-foreground",
          )}
        >
          Enterprise workspace
        </p>
      </div>
    ) : null}
  </div>
);
}
