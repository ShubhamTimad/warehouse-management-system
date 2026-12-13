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
  Users,
  Warehouse,
} from "lucide-react";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { useBrandLogoSrc } from "@/components/layout/app-brand-mark";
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
import { toTitleCase } from "@/lib/title-case";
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
    return "Admin Console";
  }, [activeTab]);

  const { src: brandLogoSrc } = useBrandLogoSrc();

  const sidebarHeader = (
    <div className="flex items-center gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent ring-1 ring-sidebar-border">
        <img src={brandLogoSrc} alt="TiMAD" className="h-7 w-auto object-contain" />
      </div>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-semibold text-sidebar-foreground">Admin Console</p>
        <p className="truncate text-xs text-sidebar-foreground/65">Superadmin</p>
      </div>
    </div>
  );

  const renderNav = () => (
    <nav className="space-y-5 p-3">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => visibleTabSet.has(item.id));
        if (!items.length) return null;

        return (
          <div key={group.label} className="space-y-1">
            <p className="px-2 text-xs font-semibold tracking-wide text-sidebar-foreground/70">
              {toTitleCase(group.label)}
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
                        className={cn(
                          "size-4 shrink-0",
                          isActive ? "text-primary" : "text-sidebar-foreground/55",
                        )}
                        aria-hidden
                      />
                      <span className="truncate">{toTitleCase(item.label)}</span>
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
    <div className="admin-shell flex h-svh min-h-0 w-full overflow-hidden bg-background text-foreground">
      <aside className="hidden h-full min-h-0 w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm lg:flex">
        <div className="flex h-[4.25rem] shrink-0 items-center gap-3 border-b border-sidebar-border px-4">
          {sidebarHeader}
        </div>
        <ScrollArea className="min-h-0 flex-1">{renderNav()}</ScrollArea>
      </aside>

      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        className="bg-sidebar text-sidebar-foreground"
        header={sidebarHeader}
        ariaLabel="Admin Navigation Menu"
      >
        {renderNav()}
      </MobileNavDrawer>

      <div className="admin-canvas flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-card/95 px-[var(--app-page-padding)] shadow-[var(--app-shadow-surface)] backdrop-blur supports-[backdrop-filter]:bg-card/90">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0 lg:hidden"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle Navigation Menu"
            >
              <Menu className="size-4 opacity-80" aria-hidden />
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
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
                  <span className="hidden max-w-[160px] truncate text-sm font-medium text-foreground md:inline">
                    {userName}
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-foreground" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-72 rounded-xl p-3 shadow-lg"
                sideOffset={8}
              >
                <DropdownMenuLabel className="space-y-1 px-1 pb-3 font-normal">
                  <span className="text-xs font-medium tracking-wide text-muted-foreground">
                    Signed in as
                  </span>
                  <div className="truncate text-sm font-semibold text-foreground">{userName}</div>
                  {userRole ? (
                    <div className="truncate text-xs text-muted-foreground">Role: {userRole}</div>
                  ) : null}
                  {userContact ? (
                    <div className="truncate text-xs text-muted-foreground">Plant: {userContact}</div>
                  ) : null}
                </DropdownMenuLabel>

                {canOpenWorkspace ? (
                  <DropdownMenuItem
                    asChild
                    className="h-10 cursor-pointer gap-2 rounded-lg px-2 text-sm font-medium"
                  >
                    <Link to="/workspace">
                      <Warehouse className="size-4 text-primary" aria-hidden />
                      Open Warehouse Workspace
                    </Link>
                  </DropdownMenuItem>
                ) : null}

                <DropdownMenuItem
                  variant="destructive"
                  className="h-10 cursor-pointer gap-2 rounded-lg px-2 text-sm font-medium"
                  onSelect={(e) => {
                    e.preventDefault();
                    setShowLogoutConfirm(true);
                  }}
                >
                  <LogOut className="size-4" aria-hidden />
                  Log Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-[var(--app-page-padding)]">
          <div className="flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col overflow-x-hidden overflow-y-auto [scrollbar-gutter:stable]">
            {children}
          </div>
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
