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
  CornerDownLeft,
  FileStack,
  ScrollText,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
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
  "label-print": Printer,
  reprint: RotateCcw,
  putaway: ArrowDownToLine,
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
};

export function workspaceLucideIcon(pageKey) {
  return ICONS[pageKey] ?? LayoutDashboard;
}

function navButtonClass(isActive) {
  return cn(
    "h-9 w-full justify-start gap-2.5 rounded-lg border border-transparent px-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-100/90 hover:text-slate-900 transition-colors",
    isActive &&
    "border-blue-100 bg-blue-50/85 text-blue-600 font-semibold shadow-2xs hover:bg-blue-100/70",
  );
}

function renderNavItems(items, activePage, onNavigate) {
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = workspaceLucideIcon(item.pageKey);
        const isActive = activePage === item.pageKey;
        return (
          <li key={item.key}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={navButtonClass(isActive)}
              onClick={() => onNavigate(item.pageKey)}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  isActive ? "text-blue-600 font-medium" : "text-slate-500",
                )}
                aria-hidden
              />

              <span className={cn("truncate", isActive ? "font-semibold" : "font-medium")}>
                {item.label}
              </span>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export function WorkspaceSidebarNav({
  activePage,
  operationItems = [],
  groups,
  adminNavItems = [],
  onNavigate,
}) {
  return (
    <nav className="space-y-4 p-3">
      <div className="space-y-1">
        <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Overview
        </p>
        <ul className="flex flex-col gap-0.5">
          <li>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={navButtonClass(activePage === "overview")}
              onClick={() => onNavigate("overview")}
            >
              <LayoutDashboard
                className={cn(
                  "size-4 shrink-0",
                  activePage === "overview"
                    ? "text-blue-600 font-medium"
                    : "text-slate-500",
                )}
                aria-hidden
              />

              <span className={cn("truncate", activePage === "overview" ? "font-semibold" : "font-medium")}>
                Dashboard
              </span>
            </Button>
          </li>
        </ul>
      </div>

      {operationItems.length > 0 ? (
        <div className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Operations
          </p>
          {renderNavItems(operationItems, activePage, onNavigate)}
        </div>
      ) : null}

      {groups.map((group) => (
        <div key={group.key} className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {group.label}
          </p>
          {renderNavItems(group.items, activePage, onNavigate)}
        </div>
      ))}

      {adminNavItems.length > 0 ? (
        <div className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Administration
          </p>
          {renderNavItems(
            adminNavItems.map((item) => ({
              key: item.key,
              label: item.label,
              pageKey: item.pageKey,
            })),
            activePage,
            onNavigate,
          )}
        </div>
      ) : null}
    </nav>
  );
}
