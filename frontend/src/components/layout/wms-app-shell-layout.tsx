import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LogOut, Menu, Settings } from "lucide-react";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export type WmsAppShellLayoutProps = {
  children: ReactNode;
  pageTitle: string;
  sidebar: ReactNode;
  userName: string;
  userRole: string;
  userContact?: string;
  canOpenAdmin?: boolean;
  onSignOut?: () => void;
  className?: string;
};

function initialsFromName(value: string): string {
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
  canOpenAdmin,
  onSignOut,
  className,
}: WmsAppShellLayoutProps) {
  const initials = useMemo(() => initialsFromName(userName), [userName]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const sidebarHeader = <AppBrandMark onDark size="md" />;

  return (
    <div className={cn("workspace-shell admin-shell flex h-svh min-h-0 w-full bg-background text-foreground", className)}>
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm lg:flex">
        <div className="flex h-[4.25rem] items-center gap-3 border-b border-sidebar-border px-4">{sidebarHeader}</div>
        <ScrollArea className="min-h-0 flex-1">{sidebar}</ScrollArea>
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
        ariaLabel="Warehouse navigation menu"
      >
        {sidebar}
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

      <div className="admin-canvas app-canvas flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-background/95 px-6 shadow-sm backdrop-blur">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0 text-sidebar-foreground lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="size-4 opacity-80" aria-hidden />
            </Button>
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground">{pageTitle}</h1>
          </div>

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
                {userContact ? <div className="truncate text-xs text-muted-foreground">{userContact}</div> : null}
              </DropdownMenuLabel>
              {canOpenAdmin ? (
                <>
                  <DropdownMenuItem asChild className="h-10 cursor-pointer gap-2 rounded-lg">
                    <Link to="/admin">
                      <Settings className="size-4" />
                      Open admin panel
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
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
