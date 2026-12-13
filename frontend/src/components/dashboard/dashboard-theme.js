import { CalendarRange, ClipboardList, Package } from "lucide-react";

export const DASHBOARD_THEMES = {
  orders: {
    icon: ClipboardList,
    tag: "Operation",
    surface:
      "border-[color-mix(in_srgb,var(--status-info)_25%,transparent)] bg-[linear-gradient(165deg,color-mix(in_srgb,var(--status-info)_9%,var(--card))_0%,var(--card)_100%)]",
    iconWrap:
      "bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-status-info ring-[color-mix(in_srgb,var(--status-info)_20%,transparent)]",
    accentBar: "from-status-info/80 via-status-info to-status-info",
    pattern:
      "bg-[radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--status-info)_12%,transparent)_0%,transparent_55%)]",
    kpiTint:
      "border-[color-mix(in_srgb,var(--status-info)_12%,transparent)] bg-[color-mix(in_srgb,var(--status-info)_4%,transparent)]",
  },
  assets: {
    icon: Package,
    tag: "Asset Register",
    surface:
      "border-primary/20 bg-[linear-gradient(135deg,color-mix(in_srgb,var(--primary)_8%,var(--card))_0%,var(--card)_45%,color-mix(in_srgb,var(--primary)_4%,var(--card))_100%)]",
    iconWrap: "bg-primary/12 text-primary ring-primary/20",
    accentBar: "from-primary/80 via-primary to-primary/70",
    pattern:
      "bg-[radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--primary)_14%,transparent)_0%,transparent_55%)]",
    kpiTint: "border-primary/10 bg-primary/[0.04]",
  },
  fy: {
    icon: CalendarRange,
    tag: "FY Verification",
    surface:
      "border-[color-mix(in_srgb,var(--status-success)_25%,transparent)] bg-[linear-gradient(160deg,color-mix(in_srgb,var(--status-success)_10%,var(--card))_0%,var(--card)_100%)]",
    iconWrap:
      "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-status-success ring-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
    accentBar: "from-status-success/80 to-status-success",
    pattern:
      "bg-[radial-gradient(circle_at_0%_0%,color-mix(in_srgb,var(--status-success)_12%,transparent)_0%,transparent_50%)]",
    kpiTint:
      "border-[color-mix(in_srgb,var(--status-success)_12%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_4%,transparent)]",
  },
  heroOrders: {
    icon: ClipboardList,
    tag: "Order",
    surface:
      "border-[color-mix(in_srgb,var(--status-info)_25%,transparent)] bg-[linear-gradient(145deg,color-mix(in_srgb,var(--status-info)_14%,var(--card))_0%,var(--card)_55%)]",
    iconWrap:
      "bg-[color-mix(in_srgb,var(--status-info)_15%,transparent)] text-status-info ring-[color-mix(in_srgb,var(--status-info)_25%,transparent)]",
    accentBar: "from-status-info/80 to-status-info",
    pattern:
      "bg-[radial-gradient(circle_at_100%_100%,color-mix(in_srgb,var(--status-info)_18%,transparent)_0%,transparent_50%)]",
  },
  heroAssets: {
    icon: Package,
    tag: "RFID",
    surface:
      "border-primary/25 bg-[linear-gradient(145deg,color-mix(in_srgb,var(--primary)_12%,var(--card))_0%,var(--card)_55%)]",
    iconWrap: "bg-primary/15 text-primary ring-primary/25",
    accentBar: "from-primary/90 to-primary",
    pattern:
      "bg-[radial-gradient(circle_at_100%_100%,color-mix(in_srgb,var(--primary)_16%,transparent)_0%,transparent_50%)]",
  },
  heroFy: {
    icon: CalendarRange,
    tag: "Financial Year",
    surface:
      "border-[color-mix(in_srgb,var(--status-success)_25%,transparent)] bg-[linear-gradient(145deg,color-mix(in_srgb,var(--status-success)_14%,var(--card))_0%,var(--card)_55%)]",
    iconWrap:
      "bg-[color-mix(in_srgb,var(--status-success)_15%,transparent)] text-status-success ring-[color-mix(in_srgb,var(--status-success)_25%,transparent)]",
    accentBar: "from-status-success/80 to-status-success",
    pattern:
      "bg-[radial-gradient(circle_at_0%_100%,color-mix(in_srgb,var(--status-success)_18%,transparent)_0%,transparent_50%)]",
  },
};
