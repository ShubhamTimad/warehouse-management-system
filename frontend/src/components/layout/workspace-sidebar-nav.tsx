import type { LucideIcon } from "lucide-react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  BookmarkCheck,
  Boxes,
  BoxSelect,
  Building2,
  Calculator,
  CalendarClock,
  CornerDownLeft,
  FileStack,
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
  Waypoints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type WorkspaceNavPageKey = string;

const ICONS: Record<string, LucideIcon> = {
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
  "warehouse-orders": ShoppingCart,
  "warehouse-reservations": CalendarClock,
  "issue-documents": FileText,
  "issue-order": ListOrdered,
  "issue-reservation": BookmarkCheck,
  "issue-execution": PlayCircle,
  "return-reservation": Undo2,
  "return-order": CornerDownLeft,
  "supplier-return": PackageX,
  "physical-documents": FileStack,
  "physical-counts": Calculator,
  "material-master": Package,
  "admin-masters": Building2,
  "admin-users": Users,
  "admin-roles": Shield,
  "admin-permissions": KeyRound,
  "admin-settings": Settings,
};

export function workspaceLucideIcon(pageKey: string): LucideIcon {
  return ICONS[pageKey] ?? LayoutDashboard;
}

type NavItem = {
  key: string;
  label: string;
  pageKey: string;
};

type NavGroup = {
  key: string;
  label: string;
  items: NavItem[];
};

type AdminNavItem = {
  key: string;
  label: string;
  pageKey: string;
};

type WorkspaceSidebarNavProps = {
  activePage: string;
  operationItems?: NavItem[];
  groups: NavGroup[];
  adminNavItems?: AdminNavItem[];
  onNavigate: (pageKey: string) => void;
};

function navButtonClass(isActive: boolean) {
  return cn(
    "h-9 w-full justify-start gap-2.5 rounded-lg border border-transparent px-2.5 text-left text-sm font-medium text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    isActive &&
      "border-sidebar-primary/30 bg-sidebar-primary/15 text-sidebar-primary-foreground shadow-sm hover:bg-sidebar-primary/20",
  );
}

function renderNavItems(
  items: NavItem[],
  activePage: string,
  onNavigate: (pageKey: string) => void,
) {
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
                className={cn("size-4 shrink-0", isActive ? "text-primary" : "text-sidebar-foreground/55")}
                aria-hidden
              />
              <span className="truncate">{item.label}</span>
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
}: WorkspaceSidebarNavProps) {
  return (
    <nav className="space-y-5 p-3">
      <div className="space-y-1">
        <p className="px-2 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase">Overview</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={navButtonClass(activePage === "overview")}
          onClick={() => onNavigate("overview")}
        >
          <LayoutDashboard
            className={cn("size-4 shrink-0", activePage === "overview" ? "text-primary" : "text-sidebar-foreground/55")}
            aria-hidden
          />
          <span className="truncate">Dashboard</span>
        </Button>
      </div>

      {operationItems.length > 0 ? (
        <div className="space-y-1">
          <p className="px-2 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase">Operations</p>
          {renderNavItems(operationItems, activePage, onNavigate)}
        </div>
      ) : null}

      {groups.map((group) => (
        <div key={group.key} className="space-y-1">
          <p className="px-2 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase">{group.label}</p>
          {renderNavItems(group.items, activePage, onNavigate)}
        </div>
      ))}

      {adminNavItems.length > 0 ? (
        <div className="space-y-1">
          <p className="px-2 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase">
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
