import { CheckCircle2, CheckSquare, Plus, RotateCcw, Save, ShieldCheck, Square, XCircle } from "lucide-react";
import { useMemo } from "react";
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
          ? "border-primary/40 bg-primary/5 text-foreground font-medium"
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
  setUserForm,
  setRoleForm,
  onPickRole,
  onSaveRole,
}) {
  const isEditing = roleForm.id !== null;
  const selectedPermissionCount = roleForm.permission_ids.length;

  // Gather all valid permission IDs across modules
  const allPermissionIds = useMemo(() => {
    const ids = [];
    if (!permissionCatalog?.modules) return ids;
    for (const mod of permissionCatalog.modules) {
      for (const tab of mod.tabs || []) {
        for (const perm of tab.permissions || []) {
          if (perm.id !== null && perm.id !== undefined) {
            ids.push(perm.id);
          }
        }
      }
    }
    return ids;
  }, [permissionCatalog]);

  const isAllSelected = useMemo(() => {
    if (!allPermissionIds.length) return false;
    return allPermissionIds.every((id) => roleForm.permission_ids.includes(id));
  }, [allPermissionIds, roleForm.permission_ids]);

  function handleToggleSelectAll() {
    if (isAllSelected) {
      setRoleForm((current) => ({
        ...current,
        permission_ids: [],
      }));
    } else {
      setRoleForm((current) => ({
        ...current,
        permission_ids: [...allPermissionIds],
      }));
    }
  }

  function getModulePermissionIds(module) {
    const ids = [];
    for (const tab of module.tabs || []) {
      for (const perm of tab.permissions || []) {
        if (perm.id !== null && perm.id !== undefined) {
          ids.push(perm.id);
        }
      }
    }
    return ids;
  }

  function handleToggleModuleSelectAll(module) {
    const moduleIds = getModulePermissionIds(module);
    const allModuleSelected = moduleIds.length > 0 && moduleIds.every((id) =>
      roleForm.permission_ids.includes(id)
    );

    setRoleForm((current) => {
      let nextIds;
      if (allModuleSelected) {
        nextIds = current.permission_ids.filter((id) => !moduleIds.includes(id));
      } else {
        const set = new Set([...current.permission_ids, ...moduleIds]);
        nextIds = Array.from(set);
      }
      return { ...current, permission_ids: nextIds };
    });
  }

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
            ? "Update the role's name, description, plant scope, and permission bundle."
            : "Bundle permissions and plant scope into a new reusable role."
        }
        headerActions={
          selectedPermissionCount ? (
            <AdminPillBadge tone="primary">
              {selectedPermissionCount} / {allPermissionIds.length} permissions selected
            </AdminPillBadge>
          ) : null
        }
        contentClassName="space-y-5 p-5"
      >
        <div className="grid gap-4">
          <MasterField label="Role Name">
            <Input
              value={roleForm.name || ""}
              placeholder="e.g. Warehouse Supervisor, Inventory Clerk"
              onChange={(event) =>
                setRoleForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
            />
          </MasterField>
          <MasterField label="Role Description">
            <textarea
              className={adminTextareaClass}
              rows={3}
              value={roleForm.description || ""}
              placeholder="Describe what this role can do (e.g. Manage inbound putaways, issue materials against reservations)."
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

        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                Permissions
              </span>
              <span className="text-xs text-muted-foreground">
                ({selectedPermissionCount} of {allPermissionIds.length})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={handleToggleSelectAll}
              >
                {isAllSelected ? (
                  <>
                    <XCircle className="size-3.5 text-red-500" aria-hidden />
                    Deselect All
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden />
                    Select All Permissions
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {permissionCatalog.modules.map((module) => {
              const moduleIds = getModulePermissionIds(module);
              const allModuleSelected =
                moduleIds.length > 0 &&
                moduleIds.every((id) => roleForm.permission_ids.includes(id));
              const someModuleSelected =
                moduleIds.some((id) => roleForm.permission_ids.includes(id));

              return (
                <section
                  key={module.key}
                  className="rounded-[var(--app-radius-surface)] border border-border/70 bg-muted/15 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <ShieldCheck className="size-4 text-primary" aria-hidden />
                      {module.title}
                    </h3>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs font-medium px-2"
                      onClick={() => handleToggleModuleSelectAll(module)}
                    >
                      {allModuleSelected ? (
                        <span className="text-muted-foreground">Deselect Module</span>
                      ) : (
                        <span className="text-primary font-medium">Select Module</span>
                      )}
                    </Button>
                  </div>
                  <div className="space-y-3">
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
              );
            })}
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
