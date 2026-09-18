import * as React from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** Shared panel surface for tables, forms, and detail blocks. */
export const adminPanelClass = "app-panel";

export const adminSelectClass =
  "flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors outline-none focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15";

export const adminTextareaClass =
  "min-h-[120px] w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-sm transition-colors outline-none focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15";

export const adminSwitchRowClass =
  "flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-muted/15 px-4 py-3";

/** Workspace tab bar — prefer WorkspaceTabsList from list-page-ui for list pages */
export const adminTabsListClass =
  "h-auto min-h-10 w-fit max-w-full flex-wrap gap-1 rounded-[var(--app-radius-surface)] border border-border/70 bg-muted/35 p-1";

export const adminTabsTriggerClass = "h-8 shrink-0 px-3.5";

/** Icon-only back control for detail/create cards (place before title or hero icon). */
export function DetailBackButton({ onClick, className }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "h-8 w-fit shrink-0 gap-1.5 px-2 text-muted-foreground hover:text-foreground",
        className,
      )}
      onClick={onClick}
      aria-label="Back"
    >
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
    </Button>
  );
}

export function AdminPanel({
  title,
  description,
  headerActions,
  onBack,
  children,
  footer,
  className,
  contentClassName,
}) {
  return (
    <div className={cn(adminPanelClass, className)}>
      {title || description || headerActions || onBack ? (
        <div className="app-panel-header">
          <div className="flex min-w-0 items-center gap-2">
            {onBack ? <DetailBackButton onClick={onBack} /> : null}
            <div className="min-w-0">
              {title ? <h3 className="app-panel-title">{title}</h3> : null}
            </div>
          </div>
          {headerActions ? (
            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className={cn(contentClassName)}>{children}</div>
      {footer ? (
        <div className="shrink-0 border-t border-border/60 bg-muted/20 px-[var(--app-card-padding)] py-3">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export function AdminTableHeaderRow({ children, className }) {
  return (
    <TableRow className={cn("border-b border-slate-200/80 bg-slate-50/90 hover:bg-slate-50/90 dark:bg-slate-850 dark:border-slate-800", className)}>
      {children}
    </TableRow>
  );
}

export function AdminTableHeadCell({ children, className }) {
  return (
    <TableHead
      className={cn(
        "h-auto px-5 py-3.5 text-xs font-bold tracking-wider uppercase",
        "text-slate-600 dark:text-slate-300 whitespace-nowrap",
        className,
      )}
    >
      {children}
    </TableHead>
  );
}

export function AdminTableCell({ children, className }) {
  return (
    <TableCell
      className={cn(
        "h-auto px-5 py-3.5 align-middle text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug",
        className,
      )}
    >
      {children}
    </TableCell>
  );
}

const pillToneClass = {
  primary: "border-primary/30 bg-primary/10 text-primary font-semibold",
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300",
  warning:
    "border-amber-200 bg-amber-50 text-amber-900 font-semibold dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-200",
  danger:
    "border-red-200 bg-red-50 text-red-800 font-semibold dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300",
  neutral: "border-border/70 bg-muted/35 text-black dark:text-white font-medium",
  info: "border-sky-200 bg-sky-50 text-sky-800 font-semibold dark:border-sky-900/40 dark:bg-sky-950/40 dark:text-sky-300",
};

/** Outline pill badge — reference-style status chips. */
export function AdminPillBadge({ children, tone = "neutral", className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium leading-none",
        pillToneClass[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function AdminStatusBadge({ active }) {
  if (active) {
    return (
      <span className="inline-flex items-center rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow-sm">
        Active
      </span>
    );
  }
  return <AdminPillBadge tone="neutral">Inactive</AdminPillBadge>;
}

export function AdminRowActions({ children, className }) {
  return (
    <div
      className={cn("inline-flex items-center justify-end gap-0.5", className)}
    >
      {children}
    </div>
  );
}

export function AdminRowAction({
  icon: Icon,
  label,
  onClick,
  disabled,
  className,
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={disabled}
      className={cn(
        "h-8 gap-1.5 px-2.5 font-normal text-foreground/75 hover:bg-muted/50 hover:text-foreground",
        className,
      )}
      onClick={onClick}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {label}
    </Button>
  );
}

/** Stacked primary + secondary line — e.g. name + email. */
export function AdminTablePrimaryCell({
  primary,
  secondary,
  onPrimaryClick,
  className,
}) {
  const primaryNode = onPrimaryClick ? (
    <button
      type="button"
      className="block max-w-[16rem] truncate text-left text-sm font-semibold text-foreground transition-colors hover:text-primary"
      onClick={onPrimaryClick}
    >
      {primary}
    </button>
  ) : (
    <span className="block max-w-[16rem] truncate text-sm font-semibold text-foreground">
      {primary}
    </span>
  );

  return (
    <div className={cn("min-w-0", className)}>
      {primaryNode}
      {secondary ? (
        <div className="mt-0.5 max-w-[16rem] truncate text-xs text-muted-foreground">
          {secondary}
        </div>
      ) : null}
    </div>
  );
}

export function AdminDetailGrid({ children, className }) {
  return (
    <dl className={cn("grid gap-4 sm:grid-cols-2", className)}>{children}</dl>
  );
}

export function AdminDetailField({ label, value, className }) {
  return (
    <div className={className}>
      <dt className="text-xs font-bold text-black dark:text-white">{label}</dt>
      <dd className="mt-1.5 text-sm font-normal leading-snug text-black dark:text-white">
        {value}
      </dd>
    </div>
  );
}

export function AdminBackLink({ to, children = "Back" }) {
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={to}>
        <ArrowLeft className="size-4" aria-hidden />
        {children}
      </Link>
    </Button>
  );
}

export function AdminPrimaryButton({ className, ...props }) {
  return <Button size="sm" className={cn(className)} {...props} />;
}

export function AdminDangerButton({ className, ...props }) {
  return (
    <Button
      size="sm"
      className={cn(
        "bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:ring-red-600/30",
        className,
      )}
      {...props}
    />
  );
}

/** Centered empty row for data tables */
export function AdminTableEmptyRow({ colSpan, children }) {
  return (
    <TableRow className="hover:bg-transparent">
      <td colSpan={colSpan} className="app-empty-state">
        {children}
      </td>
    </TableRow>
  );
}
