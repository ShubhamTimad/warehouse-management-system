import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  Building2,
  ChevronDown,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Network,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  User,
  Users,
  Warehouse,
} from "lucide-react";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { IdleTimeoutHeaderBadge } from "@/components/idle-timeout-header-badge";
import { ConfirmLogoutDialog } from "@/components/common/confirm-logout-dialog";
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

import { cn } from "@/lib/utils";

const NAV_GROUPS = [
  {
    label: "Platform",
    items: [{ id: "overview", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Configuration",
    items: [
      { id: "masters", label: "Master Setup", icon: Building2 },
      { id: "materials", label: "Material", icon: Tags },
      { id: "users", label: "User", icon: Users },
      { id: "roles", label: "Role", icon: ShieldCheck },
      { id: "permissions", label: "Permission", icon: LockKeyhole },
      { id: "settings", label: "Setting", icon: SlidersHorizontal },
      { id: "integration", label: "System Integration", icon: Network },
    ],
  },
];

function initialsFromName(value) {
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
}) {
  const initials = useMemo(() => initialsFromName(userName), [userName]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const visibleTabSet = useMemo(
    () =>
      new Set(
        visibleTabs ??
          NAV_GROUPS.flatMap((group) => group.items.map((item) => item.id)),
      ),
    [visibleTabs],
  );

  const currentTitle = useMemo(() => {
    for (const group of NAV_GROUPS) {
      const match = group.items.find((item) => item.id === activeTab);
      if (match) return match.label;
    }
    return "Admin Portal";
  }, [activeTab]);

  const sidebarHeader = <AppBrandMark size="md" />;

  const renderNav = () => (
    <nav className="space-y-5 p-3">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => visibleTabSet.has(item.id));
        if (!items.length) {
          return null;
        }

        return (
          <div key={group.label} className="space-y-1">
            <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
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
                        "h-9 w-full justify-start gap-2.5 rounded-lg border border-transparent px-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-100/90 hover:text-slate-900 transition-colors",
                        isActive &&
                          "border-blue-100 bg-blue-50/85 text-blue-600 font-semibold shadow-2xs hover:bg-blue-100/70",
                      )}
                      onClick={() => {
                        onNavigate(item.id);
                        setMobileNavOpen(false);
                      }}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          isActive
                            ? "text-blue-600 font-medium"
                            : "text-slate-500",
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
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="admin-shell flex h-dvh min-h-0 w-full overflow-hidden bg-background text-foreground">
      <aside className="hidden min-h-0 w-[260px] shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm lg:flex">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-4 py-2 bg-sidebar">
          {sidebarHeader}
        </div>
        <ScrollArea className="min-h-0 flex-1">{renderNav()}</ScrollArea>
      </aside>

      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        className="bg-sidebar text-sidebar-foreground"
        header={sidebarHeader}
        ariaLabel="Admin navigation menu"
      >
        {renderNav()}
      </MobileNavDrawer>

      <div className="admin-canvas flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-background px-6 shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0 lg:hidden"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              <Menu className="size-4 opacity-80" aria-hidden />
            </Button>
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <IdleTimeoutHeaderBadge />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 gap-2.5 rounded-full border-border bg-card py-1.5 pr-3 pl-1.5 shadow-sm hover:bg-muted/40"
                >
                  <Avatar className="size-9 ring-2 ring-primary/15">
                    <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-[160px] truncate text-sm font-medium md:inline">
                    {userName}
                  </span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-80 rounded-2xl border border-border/80 bg-card p-4 shadow-xl backdrop-blur-sm"
                sideOffset={8}
              >
                {/* Header: Avatar + User Info */}
                <div className="flex items-center gap-3 pb-3.5 border-b border-border/60">
                  <Avatar className="size-11 ring-2 ring-primary/20 shadow-xs">
                    <AvatarFallback className="bg-primary/10 text-base font-bold text-primary">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-foreground">
                      {userName}
                    </div>
                  </div>
                </div>

                {/* Structured Details: Name, Role & Plant */}
                <div className="my-3 space-y-2 rounded-xl bg-muted/40 p-3 border border-border/50 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium text-muted-foreground shrink-0">
                      <User className="size-3.5 text-primary" />
                      Name:
                    </span>
                    <span className="font-semibold text-foreground text-right truncate">
                      {userName}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2 pt-1 border-t border-border/40">
                    <span className="flex items-center gap-1.5 font-medium text-muted-foreground shrink-0">
                      <ShieldCheck className="size-3.5 text-primary" />
                      Role:
                    </span>
                    <span className="font-semibold text-foreground text-right truncate">
                      {userRole || "Administrator"}
                    </span>
                  </div>

                  {userContact ? (
                    <div className="flex items-start justify-between gap-2 pt-1 border-t border-border/40">
                      <span className="flex items-center gap-1.5 font-medium text-muted-foreground shrink-0">
                        <Building2 className="size-3.5 text-primary" />
                        Plant:
                      </span>
                      <span
                        className="font-semibold text-foreground text-right truncate max-w-[160px]"
                        title={userContact}
                      >
                        {userContact}
                      </span>
                    </div>
                  ) : null}
                </div>

                {canOpenWorkspace ? (
                  <div className="mb-2">
                    <DropdownMenuItem
                      asChild
                      className="h-10 cursor-pointer gap-2 rounded-xl text-xs font-semibold"
                    >
                      <Link to="/workspace">
                        <Warehouse className="size-4 text-primary" />
                        Open Warehouse Workspace
                      </Link>
                    </DropdownMenuItem>
                  </div>
                ) : null}

                {/* Log Out Button */}
                <DropdownMenuItem
                  className="h-10 cursor-pointer justify-center gap-2 rounded-xl text-xs font-semibold text-destructive transition-colors focus:bg-destructive/10 focus:text-destructive hover:bg-destructive/10"
                  onSelect={() => {
                    setShowLogoutConfirm(true);
                  }}
                >
                  <LogOut className="size-4 text-destructive" aria-hidden />
                  Log Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-auto overscroll-y-contain px-6 py-6">
          {children}
        </main>
      </div>

      <ConfirmLogoutDialog
        open={showLogoutConfirm}
        onOpenChange={setShowLogoutConfirm}
        onConfirm={onSignOut}
      />
    </div>
  );
}
