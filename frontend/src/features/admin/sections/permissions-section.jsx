import { RefreshCw } from "lucide-react";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";

export function PermissionsSection({
  working,
  permissionRows,
  onSyncPermissions,
}) {
  return (
    <AdminPanel
      title="Permission catalog"
      description="The complete RBAC catalog synced from the application modules."
      headerActions={
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-muted-foreground">
            {permissionRows.length}{" "}
            {permissionRows.length === 1 ? "permission" : "permissions"}
          </span>
          <Button
            type="button"
            size="sm"
            onClick={onSyncPermissions}
            disabled={working === "sync-permissions"}
          >
            <RefreshCw
              className={
                working === "sync-permissions"
                  ? "size-4 animate-spin"
                  : "size-4"
              }
              aria-hidden
            />

            {working === "sync-permissions" ? "Syncing..." : "Sync catalog"}
          </Button>
        </div>
      }
    >
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>Module</AdminTableHeadCell>
            <AdminTableHeadCell>Tab</AdminTableHeadCell>
            <AdminTableHeadCell>Code</AdminTableHeadCell>
            <AdminTableHeadCell>Description</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {permissionRows.length ? (
            permissionRows.map((permission, idx) => (
              <tr
                key={permission.code}
                className="border-b border-border/60 transition-colors hover:bg-muted/40"
              >
                <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                  {idx + 1}
                </AdminTableCell>
                <AdminTableCell className="font-medium text-foreground">
                  {permission.moduleTitle}
                </AdminTableCell>
                <AdminTableCell className="text-muted-foreground">
                  {permission.tabTitle}
                </AdminTableCell>
                <AdminTableCell>
                  <AdminPillBadge tone="neutral">
                    {permission.code}
                  </AdminPillBadge>
                </AdminTableCell>
                <AdminTableCell className="max-w-[28rem] whitespace-normal text-muted-foreground">
                  {permission.description ?? "—"}
                </AdminTableCell>
              </tr>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={5}>
              No permissions in the catalog yet.
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminPanel>
  );
}
