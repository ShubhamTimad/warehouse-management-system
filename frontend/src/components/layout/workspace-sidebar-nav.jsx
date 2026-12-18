import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  BookmarkCheck,
  Boxes,
  BoxSelect,
  Building2,
  Calculator,
  CalendarClock,
  ClipboardCheck,
  ChevronDown,
  CornerDownLeft,
  FileStack,
  ScrollText,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  Map,
  Network,
  Package,
  PackageCheck,
  PackageX,
  PlayCircle,
  Printer,
  RotateCcw,
  Settings,
  Shield,
  ShoppingCart,
  Truck,
  Undo2,
  Users,
  Warehouse,
  Waypoints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ICONS = {
  overview: LayoutDashboard,
  "goods-receipts": PackageCheck,
  "quality-inspection": ClipboardCheck,
  "label-print": Printer,
  reprint: RotateCcw,
  putaway: ArrowDownToLine,
  "warehouse-map": Map,
  map: Map,
  "stock-view": Boxes,
  "empty-bins": BoxSelect,
  "bin-transfer": ArrowLeftRight,
  "plant-transfer": Truck,
  "storage-location-transfer": Waypoints,
  "warehouse-transfer": Warehouse,
  "transfer-order": ArrowLeftRight,
  "warehouse-orders": ShoppingCart,
  "warehouse-reservations": CalendarClock,
  "issue-documents": FileText,
  "issue-order": ListOrdered,
  "issue-reservation": BookmarkCheck,
  "issue-execution": PlayCircle,
  "return-reservation": Undo2,
  "return-order": CornerDownLeft,
  "supplier-return": PackageX,
  "physical-inventory": ClipboardCheck,
  reports: ScrollText,
  "physical-documents": FileStack,
  "physical-counts": Calculator,
  "material-master": Package,
  "admin-masters": Building2,
  "admin-users": Users,
  "admin-roles": Shield,
  "admin-permissions": KeyRound,
  "admin-settings": Settings,
  "admin-integration": Network,
};

export function workspaceLucideIcon(pageKey) {
  return ICONS[pageKey] ?? LayoutDashboard;
}

function navButtonClass(isActive, collapsed) {
  return cn(
    "relative h-9 w-full rounded-[calc(var(--app-radius-surface)-2px)] font-medium text-foreground hover:bg-muted/70 focus-visible:border-transparent focus-visible:ring-0",
    collapsed ? "justify-center px-0" : "justify-start gap-2.5 pl-3 text-left",
    isActive &&
      (collapsed
        ? "border-l-0 bg-primary/10 pl-0 text-primary hover:bg-primary/15 hover:text-primary"
        : "border-l-2 border-primary bg-primary/8 pl-[calc(0.75rem-2px)] text-primary hover:bg-primary/10 hover:text-primary"),
  );
}

function renderNavItems(items, activePage, onNavigate, onPrefetch, collapsed) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = workspaceLucideIcon(item.pageKey);
        const isActive = activePage === item.pageKey;
        const prefetch = () => onPrefetch?.(item.pageKey);
        return (
          <li key={item.key}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              title={collapsed ? item.label : undefined}
              className={navButtonClass(isActive, collapsed)}
              onMouseEnter={prefetch}
              onFocus={prefetch}
              onPointerDown={prefetch}
              onClick={() => onNavigate(item.pageKey)}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  isActive ? "text-primary opacity-100" : "opacity-70",
                )}
                aria-hidden
              />

              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export function WorkspaceSidebarNav({
  activePage,
  showOverview = true,
  operationItems = [],
  groups = [],
  adminNavItems = [],
  onNavigate,
  onPrefetch,
  collapsed = false,
}) {
  const [transfersOpen, setTransfersOpen] = useState(true);
  const prefetchOverview = () => onPrefetch?.("overview");

  return (
    <nav className={cn("flex flex-col", collapsed ? "gap-2 px-1.5 py-3" : "gap-3 px-2 py-3")}>
      {showOverview ? (
        <div className="space-y-1">
          {!collapsed ? (
            <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-foreground">
              Overview
            </p>
          ) : null}
          <ul className="flex flex-col gap-1">
            <li>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                title={collapsed ? "Dashboard" : undefined}
                className={navButtonClass(activePage === "overview", collapsed)}
                onMouseEnter={prefetchOverview}
                onFocus={prefetchOverview}
                onPointerDown={prefetchOverview}
                onClick={() => onNavigate("overview")}
              >
                <LayoutDashboard
                  className={cn(
                    "size-4 shrink-0",
                    activePage === "overview" ? "text-primary opacity-100" : "opacity-70",
                  )}
                  aria-hidden
                />

                {!collapsed ? <span className="truncate">Dashboard</span> : null}
              </Button>
            </li>
          </ul>
        </div>
      ) : null}

      {operationItems.length > 0 ? (
        <div className="space-y-1">
          {!collapsed ? (
            <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-foreground">
              Operation
            </p>
          ) : null}
          {renderNavItems(operationItems, activePage, onNavigate, onPrefetch, collapsed)}
        </div>
      ) : null}

      {groups.map((group) => (
        <div key={group.key} className="space-y-1">
          {!collapsed ? (
            group.key === "transfers" ? (
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-md px-3 pb-1 text-left text-xs font-semibold tracking-wide text-foreground hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-expanded={transfersOpen}
                onMouseEnter={() => {
                  // Warm transfer chunk when user opens/hovers the group.
                  onPrefetch?.("bin-transfer");
                }}
                onClick={() => setTransfersOpen((open) => !open)}
              >
                {group.label}
                <ChevronDown
                  className={cn("size-4 transition-transform", !transfersOpen && "-rotate-90")}
                  aria-hidden
                />
              </button>
            ) : (
              <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-foreground">
                {group.label}
              </p>
            )
          ) : null}
          {collapsed || group.key !== "transfers" || transfersOpen
            ? renderNavItems(group.items, activePage, onNavigate, onPrefetch, collapsed)
            : null}
        </div>
      ))}

      {adminNavItems.length > 0 ? (
        <div className="space-y-1">
          {!collapsed ? (
            <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-foreground">
              Administration
            </p>
          ) : null}
          {renderNavItems(
            adminNavItems.map((item) => ({
              key: item.key,
              label: item.label,
              pageKey: item.pageKey,
            })),
            activePage,
            onNavigate,
            onPrefetch,
            collapsed,
          )}
        </div>
      ) : null}
    </nav>
  );
}
