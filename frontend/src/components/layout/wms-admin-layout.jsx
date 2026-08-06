import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  Building2,
  ChevronDown,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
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
      { id: "materials", label: "Materials", icon: Tags },
      { id: "users", label: "Users", icon: Users },
      { id: "roles", label: "Roles", icon: ShieldCheck },
      { id: "permissions", label: "Permissions", icon: LockKeyhole },
      { id: "settings", label: "Settings", icon: SlidersHorizontal },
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
  const visibleTabSet = useMemo(
    () =>
      new Set(
        visibleTabs ??
          NAV_GROUPS.flatMap((group) => group.items.map((item) => item.id)),
      ),
    [visibleTabs],
  );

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
    <div className="admin-shell flex h-svh min-h-0 w-full bg-background text-foreground">
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm lg:flex">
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
              className="w-72 rounded-xl p-3 shadow-lg"
              sideOffset={8}
            >
              <DropdownMenuLabel className="space-y-1 px-1 pb-3 font-normal">
                <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Signed in as
                </span>
                <div className="truncate text-sm font-semibold text-foreground">
                  {userName}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {userRole}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {userContact}
                </div>
              </DropdownMenuLabel>
              {canOpenWorkspace ? (
                <>
                  <DropdownMenuItem
                    asChild
                    className="h-10 cursor-pointer gap-2 rounded-lg"
                  >
                    <Link to="/workspace">
                      <Warehouse className="size-4" />
                      Open warehouse workspace
                    </Link>
                  </DropdownMenuItem>
                </>
              ) : null}
              <DropdownMenuItem
                className="h-10 cursor-pointer justify-center gap-2 rounded-lg text-sm font-medium text-destructive focus:bg-destructive/10 focus:text-destructive"
                onSelect={(event) => {
                  event.preventDefault();
                  onSignOut?.();
                }}
              >
                <LogOut className="size-4 text-destructive" aria-hidden />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="min-h-0 flex-1 overflow-auto px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
