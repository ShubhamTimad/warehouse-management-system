import { useMemo, useState } from "react";
import { ChevronDown, LogOut, Menu, User, ShieldCheck, Building2, Warehouse, Tag } from "lucide-react";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { IdleTimeoutHeaderBadge } from "@/components/idle-timeout-header-badge";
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
import { APP_VERSION } from "@/config/version";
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
  const initials = useMemo(() => initialsFromName(userName), [userName]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const sidebarHeader = <AppBrandMark size="md" />;
  const sidebarFooter = (
    <div className="flex items-center justify-between border-t border-sidebar-border px-4 py-2.5 text-[11px] text-sidebar-foreground/70 bg-sidebar/80">
      <span className="font-semibold tracking-wide">WMS App</span>
      <span className="rounded bg-muted/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sidebar-foreground border border-sidebar-border">
        {APP_VERSION}
      </span>
    </div>
  );

  return (
    <div
      className={cn(
        "workspace-shell admin-shell flex h-svh min-h-0 w-full overflow-hidden bg-background text-foreground",
        className,
      )}
    >
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm lg:flex">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-4 py-2 bg-sidebar">
          {sidebarHeader}
        </div>
        <ScrollArea className="min-h-0 flex-1">{sidebar}</ScrollArea>
        {sidebarFooter}
      </aside>

      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        className="bg-sidebar text-sidebar-foreground"
        header={sidebarHeader}
        footer={sidebarFooter}
        ariaLabel="Warehouse navigation menu"
      >
        {sidebar}
      </MobileNavDrawer>

      <div className="admin-canvas app-canvas flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-background/95 px-6 shadow-sm backdrop-blur">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0 text-sidebar-foreground lg:hidden"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              <Menu className="size-4 opacity-80" aria-hidden />
            </Button>
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Active Warehouse Switcher — only when 2+ warehouses are in role WH scope */}
            {availableWarehouses && availableWarehouses.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 rounded-full border-blue-200 bg-blue-50/70 px-2.5 font-semibold text-xs text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    <Warehouse className="size-3.5 text-blue-600 dark:text-blue-400" />
                    <span className="hidden sm:inline font-medium text-slate-500">WH:</span>
                    <span className="font-bold">{activeWarehouseCode || "Select WH"}</span>
                    <ChevronDown className="size-3 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 p-1.5">
                  <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Assigned Warehouses
                  </DropdownMenuLabel>
                  {availableWarehouses.map((wh) => {
                    const code = wh.warehouse_code || wh.code;
                    const isSelected = code === activeWarehouseCode;
                    return (
                      <DropdownMenuItem
                        key={code}
                        onClick={() => onSelectWarehouse?.(code)}
                        className={cn(
                          "flex items-center justify-between py-1.5 text-xs cursor-pointer rounded-md",
                          isSelected ? "bg-blue-50 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300" : ""
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <Warehouse className="size-3.5 text-slate-500" />
                          <span>{code}</span>
                          {wh.plant_code ? (
                            <span className="text-[10px] text-muted-foreground">({wh.plant_code})</span>
                          ) : null}
                        </div>
                        {isSelected ? <span className="text-blue-600">✓</span> : null}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : availableWarehouses && availableWarehouses.length === 1 ? (
              <div className="inline-flex h-8 items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-semibold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300">
                <Warehouse className="size-3.5 text-blue-600 dark:text-blue-400" />
                <span className="hidden sm:inline font-medium text-slate-500">WH:</span>
                <span className="font-bold">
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
                  className="h-9 gap-2 rounded-full border-border bg-card py-1 pr-2.5 pl-1 shadow-sm hover:bg-muted/40"
                >
                  <Avatar className="size-7 ring-2 ring-primary/15">
                    <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-[140px] truncate text-xs font-medium md:inline">
                    {userName}
                  </span>
                  <ChevronDown
                    className="size-3.5 shrink-0 text-muted-foreground"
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
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="inline-flex size-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Active Session
                      </span>
                    </div>
                  </div>
                </div>

                {/* Structured Details: Name, Role, Plant & Warehouse */}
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
                      {userRole || "Operator"}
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

                  {activeWarehouseCode ? (
                    <div className="flex items-start justify-between gap-2 pt-1 border-t border-border/40">
                      <span className="flex items-center gap-1.5 font-medium text-muted-foreground shrink-0">
                        <Warehouse className="size-3.5 text-primary" />
                        Mapped WH:
                      </span>
                      <span
                        className="font-bold text-blue-600 dark:text-blue-400 text-right truncate max-w-[160px]"
                        title={activeWarehouseCode}
                      >
                        {activeWarehouseCode}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex items-start justify-between gap-2 pt-1 border-t border-border/40">
                    <span className="flex items-center gap-1.5 font-medium text-muted-foreground shrink-0">
                      <Tag className="size-3.5 text-primary" />
                      Version:
                    </span>
                    <span className="font-mono text-xs font-semibold text-foreground text-right truncate">
                      {APP_VERSION}
                    </span>
                  </div>
                </div>

                {/* Sign Out Button */}
                <DropdownMenuItem
                  className="h-10 cursor-pointer justify-center gap-2 rounded-xl text-xs font-semibold text-destructive transition-colors focus:bg-destructive/10 focus:text-destructive hover:bg-destructive/10"
                  onSelect={() => {
                    onSignOut?.();
                  }}
                >
                  <LogOut className="size-4 text-destructive" aria-hidden />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-auto px-4 py-2 xl:px-5 xl:py-3">
          {children}
        </main>
      </div>
    </div>
  );
}
