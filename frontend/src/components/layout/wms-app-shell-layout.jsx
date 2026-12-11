import * as React from "react";
import { useMemo, useState } from "react";
import { Building2, ChevronDown, LogOut, Mail, Menu, PanelLeft, Shield, User2, Warehouse, XIcon } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { AdminStatusBadge } from "@/components/layout/admin-ui";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { IdleTimeoutHeaderBadge } from "@/components/idle-timeout-header-badge";
import { ConfirmLogoutDialog } from "@/components/common/confirm-logout-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

function initialsFromName(value) {
  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return initials || "WS";
}

export function WmsAppShellLayout({
  children,
  pageTitle,
  sidebar,
  userName,
  userRole,
  userContact,
  activeWarehouseCode = "",
  availableWarehouses = [],
  onSelectWarehouse,
  onSignOut,
  className,
}) {
  const auth = useAuth();
  const userEmail = auth?.user?.email || "";
  const initials = useMemo(() => initialsFromName(userName), [userName]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const sidebarHeader = <AppBrandMark size="md" collapsed={sidebarCollapsed} />;
  const desktopSidebar = React.isValidElement(sidebar)
    ? React.cloneElement(sidebar, { collapsed: sidebarCollapsed })
    : sidebar;

  return (
    <div
      className={cn(
        "workspace-shell flex h-svh min-h-0 w-full overflow-hidden app-canvas text-foreground",
        className,
      )}
    >
      <aside
        className={cn(
          "hidden min-h-0 shrink-0 flex-col border-r border-border/80 bg-card shadow-[var(--app-shadow-surface)] transition-[width] duration-200 lg:flex",
          sidebarCollapsed ? "w-16" : "w-60",
        )}
      >
        <div
          className={cn(
            "group flex w-full shrink-0 items-center justify-center border-b border-border/70 bg-gradient-to-br from-card via-card to-[color-mix(in_srgb,var(--brand)_6%,var(--card))] transition-colors hover:to-[color-mix(in_srgb,var(--brand)_10%,var(--card))]",
            sidebarCollapsed ? "h-16 px-2" : "h-[4.75rem] px-4 py-3",
          )}
        >
          {sidebarHeader}
        </div>
        <Separator className="shrink-0" />
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
          {desktopSidebar}
        </div>
      </aside>

      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        header={<AppBrandMark size="md" />}
        ariaLabel="Warehouse Navigation Menu"
      >
        {sidebar}
      </MobileNavDrawer>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-10 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-card/95 px-[var(--app-page-padding)] shadow-[var(--app-shadow-surface)] backdrop-blur supports-[backdrop-filter]:bg-card/90">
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
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="hidden shrink-0 lg:inline-flex"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              <PanelLeft className="size-4 opacity-80" aria-hidden />
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Active Warehouse Switcher — only when 2+ warehouses are in role WH scope */}
            {availableWarehouses && availableWarehouses.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-2.5 rounded-lg border-border bg-card py-1.5 pr-3 pl-3 shadow-sm hover:bg-muted/40"
                  >
                    <Warehouse className="size-4 text-muted-foreground" />
                    <span className="hidden text-sm font-medium text-muted-foreground sm:inline">WH:</span>
                    <span className="text-sm font-semibold text-foreground">{activeWarehouseCode || "Select WH"}</span>
                    <ChevronDown className="size-4 shrink-0 text-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72 rounded-lg p-3 shadow-lg" sideOffset={8}>
                  <DropdownMenuLabel className="px-1 pb-2 text-xs font-medium tracking-wide text-muted-foreground">
                    Assigned Warehouse
                  </DropdownMenuLabel>
                  {availableWarehouses.map((wh) => {
                    const code = wh.warehouse_code || wh.code;
                    const isSelected = code === activeWarehouseCode;
                    return (
                      <DropdownMenuItem
                        key={code}
                        onClick={() => onSelectWarehouse?.(code)}
                        className={cn(
                          "h-10 cursor-pointer gap-2 rounded-lg px-2 text-sm font-medium",
                          isSelected && "bg-primary/8 text-primary",
                        )}
                      >
                        <Warehouse className="size-4 text-muted-foreground" />
                        <span>{code}</span>
                        {wh.plant_code ? (
                          <span className="text-xs text-muted-foreground">({wh.plant_code})</span>
                        ) : null}
                        {isSelected ? <span className="ml-auto text-primary">✓</span> : null}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : availableWarehouses && availableWarehouses.length === 1 ? (
              <div className="inline-flex h-10 items-center gap-2.5 rounded-lg border border-border bg-card py-1.5 pr-3 pl-3 text-sm font-medium shadow-sm">
                <Warehouse className="size-4 text-muted-foreground" />
                <span className="hidden text-muted-foreground sm:inline">WH:</span>
                <span className="font-semibold text-foreground">
                  {activeWarehouseCode || availableWarehouses[0].warehouse_code || availableWarehouses[0].code}
                </span>
              </div>
            ) : null}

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
              <DropdownMenuContent align="end" className="w-72 rounded-xl p-3 shadow-lg" sideOffset={8}>
                <DropdownMenuLabel className="space-y-1 px-1 pb-3 font-normal">
                  <span className="text-xs font-medium tracking-wide text-muted-foreground">
                    Signed In As
                  </span>
                  <div className="truncate text-sm font-semibold text-foreground">{userName}</div>
                  {userRole ? (
                    <div className="truncate text-xs text-muted-foreground">Role: {userRole}</div>
                  ) : null}
                  {userEmail ? (
                    <div className="truncate text-xs text-muted-foreground">{userEmail}</div>
                  ) : null}
                </DropdownMenuLabel>
                <DropdownMenuItem
                  className="h-10 cursor-pointer gap-2 rounded-lg px-2 text-sm font-medium"
                  onSelect={(e) => {
                    e.preventDefault();
                    setProfileOpen(true);
                  }}
                >
                  <User2 className="size-4 text-muted-foreground" aria-hidden />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-2" />
                <DropdownMenuItem
                  variant="destructive"
                  className="h-10 cursor-pointer gap-2 rounded-lg px-2 text-sm font-medium"
                  onSelect={(e) => {
                    e.preventDefault();
                    setShowLogoutConfirm(true);
                  }}
                >
                  <LogOut className="size-4" aria-hidden />
                  Sign Out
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

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent
          className="flex max-h-[min(90dvh,40rem)] flex-col gap-0 overflow-hidden sm:max-w-[420px]"
          showCloseButton={false}
        >
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-2.5 right-2.5 z-10 size-10 rounded-full text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              aria-label="Close"
            >
              <XIcon className="size-5" aria-hidden />
            </Button>
          </DialogClose>
          <div className="dialog-surface-header shrink-0 -mx-0 border-b border-primary/10">
            <DialogHeader className="px-0 pt-0">
              <DialogTitle className="sr-only">My Profile</DialogTitle>
              <DialogDescription className="sr-only">
                Your account details, role, plant, and warehouse.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-4 pr-10">
              <Avatar className="size-14 shrink-0 ring-2 ring-primary/20 ring-offset-2 ring-offset-card">
                <AvatarFallback className="bg-primary text-base font-semibold text-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold tracking-tight text-foreground">
                  {userName}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {userEmail || userRole || "Workspace User"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <AdminStatusBadge active />
                </div>
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
            <div className="space-y-3">
              {[
                { icon: Mail, label: "Email", value: userEmail || "—" },
                { icon: Shield, label: "Role", value: userRole || "—" },
                { icon: Building2, label: "Plant", value: userContact || "—" },
                {
                  icon: Warehouse,
                  label: "Warehouse",
                  value:
                    availableWarehouses?.length > 0
                      ? availableWarehouses
                          .map((w) => w.warehouse_code || w.code)
                          .filter(Boolean)
                          .join(", ")
                      : activeWarehouseCode || "—",
                },
              ].map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="flex items-start gap-3 rounded-xl border border-border/40 bg-muted/20 px-4 py-3 transition-colors hover:bg-muted/35"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
                      {label}
                    </p>
                    <div className="mt-0.5 break-words text-sm font-medium leading-snug text-foreground">
                      {value}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmLogoutDialog
        open={showLogoutConfirm}
        onOpenChange={setShowLogoutConfirm}
        onConfirm={onSignOut}
      />
    </div>
  );
}
