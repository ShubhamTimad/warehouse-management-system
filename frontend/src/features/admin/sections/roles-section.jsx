import { Plus, RotateCcw, Save, ShieldCheck } from "lucide-react";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  AdminTablePrimaryCell,
  adminTextareaClass,
} from "@/components/layout/admin-ui";
import {
  MasterField,
  MasterFormActions,
} from "@/features/admin/components/master-setup-ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";

function CheckPill({ checked, label, onChange }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
        checked
          ? "border-primary/40 bg-primary/5 text-foreground"
          : "border-border/70 bg-background text-muted-foreground hover:border-border hover:bg-muted/40",
      )}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <span className="truncate font-medium">{label}</span>
    </label>
  );
}

export function RolesSection({
  working,
  roles,
  plants,
  permissionCatalog,
  roleForm,
  emptyRoleForm,
  setRoleForm,
  onPickRole,
  onSaveRole,
}) {
  const isEditing = roleForm.id !== null;
  const selectedPermissionCount = roleForm.permission_ids.length;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <AdminPanel
        title="Role library"
        description="Select a role to edit its scope and permissions."
        headerActions={
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              {roles.length} {roles.length === 1 ? "role" : "roles"}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setRoleForm(emptyRoleForm)}
            >
              <Plus className="size-4" aria-hidden />
              New role
            </Button>
          </div>
        }
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Name</AdminTableHeadCell>
              <AdminTableHeadCell>Description</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Plant scope
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {roles.length ? (
              roles.map((role) => (
                <tr
                  key={role.id}
                  data-state={roleForm.id === role.id ? "selected" : undefined}
                  className="cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/40 data-[state=selected]:bg-primary/5"
                  onClick={() => onPickRole(role.id)}
                >
                  <AdminTableCell>
                    <AdminTablePrimaryCell primary={role.name} />
                  </AdminTableCell>
                  <AdminTableCell className="max-w-[22rem] whitespace-normal text-muted-foreground">
                    {role.description ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="text-right">
                    {role.org_unit_ids.length ? (
                      <AdminPillBadge tone="neutral">
                        {role.org_unit_ids.length}{" "}
                        {role.org_unit_ids.length === 1 ? "plant" : "plants"}
                      </AdminPillBadge>
                    ) : (
                      <AdminPillBadge tone="success">All plants</AdminPillBadge>
                    )}
                  </AdminTableCell>
                </tr>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={3}>
                No roles created yet.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminPanel>

      <AdminPanel
        title={isEditing ? "Edit role" : "Create role"}
        description={
          isEditing
            ? "Update the role's plant scope and permission bundle."
            : "Bundle permissions and plant scope into a reusable role."
        }
        headerActions={
          selectedPermissionCount ? (
            <AdminPillBadge tone="primary">
              {selectedPermissionCount} selected
            </AdminPillBadge>
          ) : null
        }
        contentClassName="space-y-5 p-5"
      >
        <div className="grid gap-4">
          <MasterField label="Name">
            <Input
              value={roleForm.name}
              placeholder="Warehouse Supervisor"
              onChange={(event) =>
                setRoleForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
            />
          </MasterField>
          <MasterField label="Description">
            <textarea
              className={adminTextareaClass}
              rows={3}
              value={roleForm.description}
              placeholder="Describe what this role can do."
              onChange={(event) =>
                setRoleForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </MasterField>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">
              Plant scope
            </span>
            <span className="text-xs text-muted-foreground">
              {roleForm.org_unit_ids.length
                ? `${roleForm.org_unit_ids.length} selected`
                : "All plants"}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {plants.map((plant) => (
              <CheckPill
                key={plant.id}
                label={plant.code}
                checked={roleForm.org_unit_ids.includes(plant.id)}
                onChange={(checked) =>
                  setRoleForm((current) => ({
                    ...current,
                    org_unit_ids: checked
                      ? [...current.org_unit_ids, plant.id]
                      : current.org_unit_ids.filter(
                          (orgUnitId) => orgUnitId !== plant.id,
                        ),
                  }))
                }
              />
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <span className="text-sm font-medium text-foreground">
            Permissions
          </span>
          <div className="space-y-3">
            {permissionCatalog.modules.map((module) => (
              <section
                key={module.key}
                className="rounded-[var(--app-radius-surface)] border border-border/70 bg-muted/15 p-4"
              >
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <ShieldCheck className="size-4 text-primary" aria-hidden />
                  {module.title}
                </h3>
                <div className="mt-3 space-y-3">
                  {module.tabs.map((tab) => (
                    <div key={`${module.key}-${tab.key}`} className="space-y-2">
                      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {tab.title}
                      </span>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {tab.permissions
                          .filter((permission) => permission.id !== null)
                          .map((permission) => (
                            <CheckPill
                              key={permission.code}
                              label={permission.code}
                              checked={roleForm.permission_ids.includes(
                                permission.id,
                              )}
                              onChange={(checked) =>
                                setRoleForm((current) => ({
                                  ...current,
                                  permission_ids: checked
                                    ? [...current.permission_ids, permission.id]
                                    : current.permission_ids.filter(
                                        (permissionId) =>
                                          permissionId !== permission.id,
                                      ),
                                }))
                              }
                            />
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        <MasterFormActions>
          <Button
            type="button"
            onClick={onSaveRole}
            disabled={working === "save-role"}
          >
            {isEditing ? (
              <Save className="size-4" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            {working === "save-role"
              ? "Saving..."
              : isEditing
                ? "Save role"
                : "Create role"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setRoleForm(emptyRoleForm)}
          >
            <RotateCcw className="size-4" aria-hidden />
            Reset
          </Button>
        </MasterFormActions>
      </AdminPanel>
    </div>
  );
}
