import type { SVGProps } from "react";

export type WorkspaceIconName =
  | "dashboard"
  | "goods-receipt"
  | "label-print"
  | "reprint"
  | "putaway"
  | "bin-stock"
  | "empty-bin"
  | "physical-inventory"
  | "bin-transfer"
  | "plant-transfer"
  | "storage-transfer"
  | "issue-document"
  | "issue-order"
  | "issue-reservation"
  | "issue-execution"
  | "return"
  | "plant"
  | "warehouse"
  | "role"
  | "search"
  | "bell"
  | "chevron-down"
  | "menu"
  | "arrow-right"
  | "logout"
  | "cube"
  | "bins-in-use"
  | "table"
  | "users"
  | "permissions"
  | "settings";

interface WorkspaceIconProps extends SVGProps<SVGSVGElement> {
  name: WorkspaceIconName;
}

export function WorkspaceIcon({ name, ...props }: WorkspaceIconProps) {
  const iconProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...props,
  };

  switch (name) {
    case "dashboard":
      return (
        <svg {...iconProps}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="4.5" rx="1.5" />
          <rect x="13.5" y="11.5" width="7" height="9" rx="1.5" />
          <rect x="3.5" y="13" width="7" height="7.5" rx="1.5" />
        </svg>
      );
    case "goods-receipt":
      return (
        <svg {...iconProps}>
          <path d="M5 8.5h14l-1.2 9.5H6.2L5 8.5Z" />
          <path d="M7.5 8.5V6.8A2.8 2.8 0 0 1 10.3 4h3.4a2.8 2.8 0 0 1 2.8 2.8v1.7" />
          <path d="M9 12h6" />
        </svg>
      );
    case "label-print":
      return (
        <svg {...iconProps}>
          <path d="M7 9V4.5h10V9" />
          <rect x="5" y="9" width="14" height="7" rx="2" />
          <path d="M8 13h8" />
          <path d="M8 16.5h8V20H8z" />
        </svg>
      );
    case "reprint":
      return (
        <svg {...iconProps}>
          <path d="M7 9V4.5h10V9" />
          <rect x="5" y="9" width="14" height="7" rx="2" />
          <path d="M8 16.5h8V20H8z" />
          <path d="M9 12.5a3 3 0 1 1 1.2 2.4" />
          <path d="M8.6 11.3 9.3 13.6 11.6 12.9" />
        </svg>
      );
    case "putaway":
      return (
        <svg {...iconProps}>
          <path d="m12 4 7 4-7 4-7-4 7-4Z" />
          <path d="M5 8v8l7 4 7-4V8" />
          <path d="M12 12v8" />
          <path d="m9.5 14.5 2.5 2.5 2.5-2.5" />
        </svg>
      );
    case "bin-stock":
      return (
        <svg {...iconProps}>
          <path d="M4.5 7.5h15v11h-15z" />
          <path d="M4.5 12h15" />
          <path d="M9.5 7.5v11" />
          <path d="M14.5 7.5v11" />
        </svg>
      );
    case "empty-bin":
      return (
        <svg {...iconProps}>
          <path d="M5.5 9.5h13l-1 8.5h-11z" />
          <path d="M8 9.5V7.8A2.8 2.8 0 0 1 10.8 5h2.4A2.8 2.8 0 0 1 16 7.8v1.7" />
        </svg>
      );
    case "physical-inventory":
      return (
        <svg {...iconProps}>
          <path d="M8 4.5h8" />
          <path d="M9.5 3.5h5v2.2h-5z" />
          <rect x="6" y="5.7" width="12" height="14.3" rx="2" />
          <path d="M9 10h6" />
          <path d="M9 13h6" />
          <path d="m9 16 1.3 1.3L14 13.6" />
        </svg>
      );
    case "bin-transfer":
      return (
        <svg {...iconProps}>
          <path d="M7 7h11" />
          <path d="m15 4 3 3-3 3" />
          <path d="M17 17H6" />
          <path d="m9 14-3 3 3 3" />
        </svg>
      );
    case "plant-transfer":
      return (
        <svg {...iconProps}>
          <rect x="4" y="6" width="6" height="12" rx="1.5" />
          <rect x="14" y="6" width="6" height="12" rx="1.5" />
          <path d="M10.5 10h3" />
          <path d="m12 8.5 1.5 1.5L12 11.5" />
          <path d="M13.5 14h-3" />
          <path d="m12 15.5-1.5-1.5L12 12.5" />
        </svg>
      );
    case "storage-transfer":
      return (
        <svg {...iconProps}>
          <path d="M4.5 8h8v5h-8z" />
          <path d="M11.5 11h8" />
          <path d="m17 8 3 3-3 3" />
          <path d="M7.5 13v5" />
          <path d="M4.5 18h6" />
        </svg>
      );
    case "issue-document":
      return (
        <svg {...iconProps}>
          <path d="M7 4.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V6A1.5 1.5 0 0 1 7.5 4.5Z" />
          <path d="M14 4.5V9h4" />
          <path d="M9 12h6" />
          <path d="M9 15h6" />
        </svg>
      );
    case "issue-order":
    case "issue-reservation":
    case "issue-execution":
      return (
        <svg {...iconProps}>
          <path d="M6 7.5h8" />
          <path d="m11 4.5 3 3-3 3" />
          <path d="M18 10.5v6A2.5 2.5 0 0 1 15.5 19h-7A2.5 2.5 0 0 1 6 16.5V13" />
          <path d="m9 16 1.8 1.8L15.5 13" />
        </svg>
      );
    case "return":
      return (
        <svg {...iconProps}>
          <path d="M7 8.5h9a4 4 0 1 1 0 8H8" />
          <path d="m9.5 5.5-3 3 3 3" />
        </svg>
      );
    case "plant":
      return (
        <svg {...iconProps}>
          <path d="M4.5 18.5h15" />
          <path d="M6 18.5V7.5h5v11" />
          <path d="M13 18.5v-9h5.5v9" />
          <path d="M8 10.5h1" />
          <path d="M8 13.5h1" />
          <path d="M15.5 12.5h1" />
        </svg>
      );
    case "warehouse":
      return (
        <svg {...iconProps}>
          <path d="m3.5 10 8.5-6 8.5 6" />
          <path d="M5.5 9.5V19h13V9.5" />
          <path d="M9 19v-5.5h6V19" />
        </svg>
      );
    case "role":
      return (
        <svg {...iconProps}>
          <circle cx="12" cy="8" r="3" />
          <path d="M5 19a7 7 0 0 1 14 0" />
        </svg>
      );
    case "search":
      return (
        <svg {...iconProps}>
          <circle cx="11" cy="11" r="6" />
          <path d="m16 16 4 4" />
        </svg>
      );
    case "bell":
      return (
        <svg {...iconProps}>
          <path d="M8 18.5h8" />
          <path d="M9 18.5a3 3 0 0 0 6 0" />
          <path d="M6.5 16.5h11a1 1 0 0 0 .8-1.6l-1.1-1.5V10a5.2 5.2 0 1 0-10.4 0v3.4l-1.1 1.5a1 1 0 0 0 .8 1.6Z" />
        </svg>
      );
    case "chevron-down":
      return (
        <svg {...iconProps}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case "menu":
      return (
        <svg {...iconProps}>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </svg>
      );
    case "arrow-right":
      return (
        <svg {...iconProps}>
          <path d="M5 12h14" />
          <path d="m14 7 5 5-5 5" />
        </svg>
      );
    case "logout":
      return (
        <svg {...iconProps}>
          <path d="M10 5H6.5A2.5 2.5 0 0 0 4 7.5v9A2.5 2.5 0 0 0 6.5 19H10" />
          <path d="M14 8.5 18.5 12 14 15.5" />
          <path d="M9 12h9.5" />
        </svg>
      );
    case "cube":
      return (
        <svg {...iconProps}>
          <path d="m12 4 7 4-7 4-7-4 7-4Z" />
          <path d="M5 8v8l7 4 7-4V8" />
          <path d="M12 12v8" />
        </svg>
      );
    case "bins-in-use":
      return (
        <svg {...iconProps}>
          <path d="M4.5 7.5h6v6h-6z" />
          <path d="M13.5 7.5h6v6h-6z" />
          <path d="M9 16.5h6v3h-6z" />
          <path d="M10.5 10.5h3" />
          <path d="M12 9v3" />
        </svg>
      );
    case "table":
      return (
        <svg {...iconProps}>
          <rect x="4" y="5.5" width="16" height="13" rx="2" />
          <path d="M4 10.5h16" />
          <path d="M9.5 10.5v8" />
          <path d="M15 10.5v8" />
        </svg>
      );
    case "users":
      return (
        <svg {...iconProps}>
          <circle cx="9" cy="8" r="3" />
          <circle cx="17" cy="9.5" r="2.5" />
          <path d="M4.5 18.5a4.5 4.5 0 0 1 9 0" />
          <path d="M14.5 17a3.5 3.5 0 0 1 5.5 1.5" />
        </svg>
      );
    case "permissions":
      return (
        <svg {...iconProps}>
          <circle cx="8" cy="8.5" r="3" />
          <path d="m10.5 11 9.5 18" />
          <path d="M14.5 6.5h3" />
          <path d="M16 5v3" />
        </svg>
      );
    case "settings":
      return (
        <svg {...iconProps}>
          <circle cx="12" cy="12" r="2.8" />
          <path d="M12 3.5v2.2" />
          <path d="M12 18.3v2.2" />
          <path d="M3.5 12h2.2" />
          <path d="M18.3 12h2.2" />
          <path d="m5.8 5.8 1.6 1.6" />
          <path d="m16.6 16.6 1.6 1.6" />
          <path d="m18.2 5.8-1.6 1.6" />
          <path d="m7.4 16.6-1.6 1.6" />
        </svg>
      );
    default:
      return (
        <svg {...iconProps}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}
