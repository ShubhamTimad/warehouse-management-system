import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ChevronDown,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Shield,
  Users,
  Warehouse,
} from "lucide-react";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AdminTab } from "@/features/admin/types";
import { cn } from "@/lib/utils";

type NavItem = {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
};

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Platform",
    items: [{ id: "overview", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Configuration",
    items: [
      { id: "masters", label: "Master Setup", icon: Warehouse },
      { id: "materials", label: "Materials", icon: Package },
      { id: "users", label: "Users", icon: Users },
      { id: "roles", label: "Roles", icon: Shield },
      { id: "permissions", label: "Permissions", icon: KeyRound },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

export type WmsAdminLayoutProps = {
  children: ReactNode;
  activeTab: AdminTab;
  onNavigate: (tab: AdminTab) => void;
  visibleTabs?: AdminTab[];
  canOpenWorkspace?: boolean;
  userName: string;
  userRole: string;
  userContact: string;
  onSignOut?: () => void;
};

function initialsFromName(value: string): string {
  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return initials || "AD";
}

export function WmsAdminLayout({
  children,
  activeTab,
  onNavigate,
  visibleTabs,
  canOpenWorkspace,
  userName,
  userRole,
  userContact,
  onSignOut,
}: WmsAdminLayoutProps) {
  const initials = useMemo(() => initialsFromName(userName), [userName]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const visibleTabSet = useMemo(() => new Set(visibleTabs ?? NAV_GROUPS.flatMap((group) => group.items.map((item) => item.id))), [visibleTabs]);

  const sidebarHeader = <AppBrandMark onDark size="md" />;

  const renderNav = () => (
    <nav className="space-y-5 p-3">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => visibleTabSet.has(item.id));
        if (!items.length) {
          return null;
        }

        return (
        <div key={group.label} className="space-y-1">
          <p className="px-2 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase">
            {group.label}
          </p>
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <li key={item.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "h-9 w-full justify-start gap-2.5 rounded-lg border border-transparent px-2.5 text-left text-sm font-medium text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      isActive &&
                        "border-sidebar-primary/30 bg-sidebar-primary/15 text-sidebar-primary-foreground shadow-sm hover:bg-sidebar-primary/20",
                    )}
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileNavOpen(false);
                    }}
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
        </div>
        );
      })}
    </nav>
  );

  return (
    <div className="admin-shell flex h-svh min-h-0 w-full bg-background text-foreground">
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm lg:flex">
        <div className="flex h-[4.25rem] items-center gap-3 border-b border-sidebar-border px-4">
          {sidebarHeader}
        </div>
        <ScrollArea className="min-h-0 flex-1">{renderNav()}</ScrollArea>
        {onSignOut ? (
          <div className="border-t border-sidebar-border p-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start gap-2 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onSignOut}
            >
              <LogOut className="size-4" />
              Sign out
            </Button>
          </div>
        ) : null}
      </aside>

      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        className="bg-sidebar text-sidebar-foreground"
        header={sidebarHeader}
        ariaLabel="Admin navigation menu"
      >
        {renderNav()}
        {onSignOut ? (
          <div className="border-t border-sidebar-border p-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start gap-2 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onSignOut}
            >
              <LogOut className="size-4" />
              Sign out
            </Button>
          </div>
        ) : null}
      </MobileNavDrawer>

      <div className="admin-canvas flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-background/95 px-6 shadow-sm backdrop-blur">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 lg:hidden"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="size-4 opacity-80" aria-hidden />
          </Button>
          <div className="hidden flex-1 lg:block" aria-hidden />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-11 gap-2.5 rounded-full border-border bg-card py-1.5 pr-3 pl-1.5 shadow-sm hover:bg-muted/40"
              >
                <Avatar className="size-9 ring-2 ring-primary/15">
                  <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{initials}</AvatarFallback>
                </Avatar>
                <span className="hidden max-w-[160px] truncate text-sm font-medium md:inline">{userName}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 rounded-xl p-3 shadow-lg" sideOffset={8}>
              <DropdownMenuLabel className="space-y-1 px-1 pb-3 font-normal">
                <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Signed in as</span>
                <div className="truncate text-sm font-semibold text-foreground">{userName}</div>
                <div className="truncate text-xs text-muted-foreground">{userRole}</div>
                <div className="truncate text-xs text-muted-foreground">{userContact}</div>
              </DropdownMenuLabel>
              {canOpenWorkspace ? (
                <>
                  <DropdownMenuItem asChild className="h-10 cursor-pointer gap-2 rounded-lg">
                    <Link to="/workspace">
                      <Warehouse className="size-4" />
                      Open warehouse workspace
                    </Link>
                  </DropdownMenuItem>
                </>
              ) : null}
              <DropdownMenuItem
                className="h-10 cursor-pointer justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground focus:bg-primary/90 focus:text-primary-foreground"
                onSelect={(event) => {
                  event.preventDefault();
                  onSignOut?.();
                }}
              >
                <LogOut className="size-4" aria-hidden />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="min-h-0 flex-1 overflow-auto px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
