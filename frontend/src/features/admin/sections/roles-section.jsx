import { ArrowLeft, CheckCircle2, CheckSquare, Pencil, Plus, RotateCcw, Save, ShieldCheck, Square, XCircle } from"lucide-react";
import { useMemo, useState } from"react";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  AdminTablePrimaryCell,
  adminTextareaClass,
} from"@/components/layout/admin-ui";
import { AdminDataTable, AdminTableBodyRow, ListPageHeader } from"@/components/layout/list-page-ui";
import {
  MasterField,
  MasterFormActions,
} from"@/features/admin/components/master-setup-ui";
import { Button } from"@/components/ui/button";
import { Checkbox } from"@/components/ui/checkbox";
import { Input } from"@/components/ui/input";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn } from"@/lib/utils";

function CheckPill({ checked, label, onChange }) {
  return (
    <label
      className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
        checked
          ?"border-primary/40 bg-primary/5 text-foreground font-medium"
          :"border-border/70 bg-background text-muted-foreground hover:border-border hover:bg-muted/40",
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
  warehouses = [],
  permissionCatalog,
  roleForm,
  emptyRoleForm,
  setRoleForm,
  onPickRole,
  onSaveRole,
}) {
  const [viewMode, setViewMode] = useState("list"); // 'list' | 'form'
  const isEditing = roleForm.id !== null;
  const selectedPermissionCount = roleForm.permission_ids.length;

  const scopedWarehouses = useMemo(() => {
    const list = Array.isArray(warehouses) ? warehouses : [];
    if (!roleForm.org_unit_ids?.length) return list;
    const plantSet = new Set(roleForm.org_unit_ids);
    return list.filter((warehouse) => plantSet.has(warehouse.plant_id));
  }, [warehouses, roleForm.org_unit_ids]);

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

  function handleOpenCreate() {
    setRoleForm(emptyRoleForm);
    setViewMode("form");
  }

  function handleOpenEdit(roleId) {
    onPickRole(roleId);
    setViewMode("form");
  }

  function handleBackToList() {
    setViewMode("list");
    setRoleForm(emptyRoleForm);
  }

  async function handleSave() {
    const success = await onSaveRole();
    if (success !== false) {
      setViewMode("list");
      setRoleForm(emptyRoleForm);
    }
  }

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

  function handleTogglePlant(plantId, checked) {
    setRoleForm((current) => {
      const nextOrgUnitIds = checked
        ? [...current.org_unit_ids, plantId]
        : current.org_unit_ids.filter((orgUnitId) => orgUnitId !== plantId);

      const allowedPlantIds = new Set(nextOrgUnitIds);
      const nextWarehouseIds =
        nextOrgUnitIds.length === 0
          ? current.warehouse_ids
          : (current.warehouse_ids || []).filter((warehouseId) => {
              const warehouse = (warehouses || []).find(
                (item) => String(item.id) === String(warehouseId),
              );
              return warehouse && allowedPlantIds.has(warehouse.plant_id);
            });

      return {
        ...current,
        org_unit_ids: nextOrgUnitIds,
        warehouse_ids: nextWarehouseIds,
      };
    });
  }

  function handleToggleWarehouse(warehouseId, checked) {
    const id = String(warehouseId);
    setRoleForm((current) => ({
      ...current,
      warehouse_ids: checked
        ? [...(current.warehouse_ids || []), id]
        : (current.warehouse_ids || []).filter(
            (existingId) => String(existingId) !== id,
          ),
    }));
  }

  // 1. Render Full-Page Create / Edit Role Form View
  if (viewMode ==="form") {
    return (
      <div className="space-y-6">
        {/* Navigation & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBackToList}
              className="gap-1.5"
            >
              <ArrowLeft className="size-4" aria-hidden />
              
            </Button>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {isEditing ?"Edit role" :"Create role"}
              </h2>
              {/* <p className="text-xs text-muted-foreground">
                {isEditing
                  ?"Update the role's name, description, plant scope, and permission bundle."
                  :"Define a new role, description, plant scope, and assign permissions."}
              </p> */}
            </div>
          </div>

          {selectedPermissionCount ? (
            <AdminPillBadge tone="primary">
              {selectedPermissionCount} / {allPermissionIds.length} permissions selected
            </AdminPillBadge>
          ) : null}
        </div>

        {/* Role Details Form Panel */}
        <AdminPanel contentClassName="space-y-6 p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <MasterField label="Role Name">
              <Input
                value={roleForm.name ||""}
                placeholder="e.g. Warehouse Supervisor, Inventory Clerk"
                onChange={(event) =>
                  setRoleForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                autoFocus
              />
            </MasterField>
            <MasterField label="Role Description">
              <textarea
                className={adminTextareaClass}
                rows={3}
                value={roleForm.description ||""}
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

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-sm font-semibold text-foreground">
                Plant Scope
              </span>
              <span className="text-xs text-muted-foreground">
                {roleForm.org_unit_ids.length
                  ? `${roleForm.org_unit_ids.length} plant(s) selected`
                  :"All plants (unrestricted)"}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {plants.map((plant) => (
                <CheckPill
                  key={plant.id}
                  label={plant.code}
                  checked={roleForm.org_unit_ids.includes(plant.id)}
                  onChange={(checked) => handleTogglePlant(plant.id, checked)}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-sm font-semibold text-foreground">
                WH Scope
              </span>
              <span className="text-xs text-muted-foreground">
                {(roleForm.warehouse_ids || []).length
                  ? `${roleForm.warehouse_ids.length} warehouse(s) selected`
                  :"All warehouses (unrestricted)"}
              </span>
            </div>
            {scopedWarehouses.length ? (
              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                {scopedWarehouses.map((warehouse) => {
                  const warehouseId = String(warehouse.id);
                  return (
                    <CheckPill
                      key={warehouseId}
                      label={warehouse.warehouse_code}
                      checked={(roleForm.warehouse_ids || []).includes(warehouseId)}
                      onChange={(checked) =>
                        handleToggleWarehouse(warehouseId, checked)
                      }
                    />
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {roleForm.org_unit_ids.length
                  ?"No warehouses for the selected plant(s)."
                  :"No warehouses available."}
              </p>
            )}
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Permissions Matrix
                </span>
                <span className="text-xs text-muted-foreground">
                  ({selectedPermissionCount} of {allPermissionIds.length} assigned)
                </span>
              </div>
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

            <div className="space-y-4">
              {permissionCatalog.modules.map((module) => {
                const moduleIds = getModulePermissionIds(module);
                const allModuleSelected =
                  moduleIds.length > 0 &&
                  moduleIds.every((id) => roleForm.permission_ids.includes(id));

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
                          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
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

          <MasterFormActions className="pt-4 border-t border-border/60">
            <Button
              type="button"
              onClick={handleSave}
              disabled={working ==="save-role"}
            >
              {isEditing ? (
                <Save className="size-4" aria-hidden />
              ) : (
                <Plus className="size-4" aria-hidden />
              )}
              {working ==="save-role"
                ?"Saving..."
                : isEditing
                  ?"Save role"
                  :"Create role"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleBackToList}
            >
              <ArrowLeft className="size-4" aria-hidden />
              Cancel
            </Button>
          </MasterFormActions>
        </AdminPanel>
      </div>
    );
  }

  // 2. Render Full-Page Role Library List View
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ListPageHeader
        title="Role library"
        actions={
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              {roles.length} {roles.length === 1 ?"role" :"roles"}
            </span>
            <Button
              type="button"
              size="sm"
              onClick={handleOpenCreate}
              className="gap-1.5"
            >
              <Plus className="size-4" aria-hidden />
              New role
            </Button>
          </div>
        }
      />

      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>Name</AdminTableHeadCell>
              <AdminTableHeadCell>Description</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-left">
                Plant Scope
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-left">
                WH Scope
              </AdminTableHeadCell>
              <AdminTableHeadCell className="w-24 text-right">Actions</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {roles.length ? (
              roles.map((role, idx) => (
                <AdminTableBodyRow
                  key={role.id}
                  data-state={roleForm.id === role.id ?"selected" : undefined}
                  interactive={false}
                >
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {role.name}
                  </AdminTableCell>
                  <AdminTableCell className="max-w-[22rem] whitespace-normal text-sm font-medium text-slate-900 dark:text-slate-100">
                    {role.description ??"—"}
                  </AdminTableCell>
                  <AdminTableCell className="text-left">
                    {role.org_unit_ids?.length ? (
                      <AdminPillBadge tone="neutral">
                        {role.org_unit_ids.length}{""}
                        {role.org_unit_ids.length === 1 ?"plant" :"plants"}
                      </AdminPillBadge>
                    ) : (
                      <AdminPillBadge tone="success">All plants</AdminPillBadge>
                    )}
                  </AdminTableCell>
                  <AdminTableCell className="text-left">
                    {(role.warehouse_ids || []).length ? (
                      <AdminPillBadge tone="neutral">
                        {role.warehouse_ids.length}{""}
                        {role.warehouse_ids.length === 1 ?"WH" :"WHs"}
                      </AdminPillBadge>
                    ) : (
                      <AdminPillBadge tone="success">All WHs</AdminPillBadge>
                    )}
                  </AdminTableCell>
                  <AdminTableCell className="w-24 text-right">
                    <div className="flex items-center justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 px-2.5 text-xs font-medium"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEdit(role.id);
                        }}
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        Edit
                      </Button>
                    </div>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                No roles created yet.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
