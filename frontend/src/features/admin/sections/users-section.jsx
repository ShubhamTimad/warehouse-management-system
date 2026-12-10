import { useEffect, useMemo, useState } from"react";
import { ArrowLeft, Building2, Calendar, Clock, Eye, History, Mail, Pencil, Phone, Plus, Search, Send, Shield, User, UserCheck, UserPlus, Warehouse } from"lucide-react";
import { AuditLogTimeline } from"@/components/common/audit-log-timeline";
import {
  AdminPillBadge,
  AdminStatusBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  AdminTablePrimaryCell,
  adminSelectClass,
  adminSwitchRowClass,
} from"@/components/layout/admin-ui";
import { AdminDataTable, AdminTableBodyRow, AdminTablePagination, ListPageHeader } from "@/components/layout/list-page-ui";
import {
  MasterField,
  MasterFormActions,
  MasterFormGrid,
} from"@/features/admin/components/master-setup-ui";
import { Button } from"@/components/ui/button";
import { PageLoader } from"@/components/ui/page-loader";
import { Input } from"@/components/ui/input";
import { Switch } from"@/components/ui/switch";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { api } from"@/lib/api";

function matchesUserSearch(user, query) {
  const norm = query.trim().toLowerCase();
  if (!norm) return true;
  return (
    user.full_name?.toLowerCase().includes(norm) ||
    user.username?.toLowerCase().includes(norm) ||
    user.email?.toLowerCase().includes(norm) ||
    user.phone?.toLowerCase().includes(norm) ||
    user.role?.name?.toLowerCase().includes(norm) ||
    user.org_unit?.name?.toLowerCase().includes(norm) ||
    user.warehouse_code?.toLowerCase().includes(norm)
  );
}

function getInitials(name) {
  if (!name) return"U";
  const parts = name.trim().split("");
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getRoleName(roleId, user, roles) {
  if (user?.role?.name) return user.role.name;
  if (!roleId) return "No Role";
  const matched = roles?.find((r) => String(r.id) === String(roleId));
  return matched ? matched.name : "User";
}

function getRolePlantScope(roleId, user, roles, plants) {
  const matched = roles?.find((r) => String(r.id) === String(roleId)) || user?.role;
  if (!matched) return "All Plants (Global)";
  if (matched.org_units && matched.org_units.length > 0) {
    return matched.org_units.map((p) => p.name || p.code).join(", ");
  }
  if (matched.org_unit_ids && matched.org_unit_ids.length > 0) {
    const names = plants
      ?.filter((p) => matched.org_unit_ids.includes(p.id))
      .map((p) => p.name || p.code);
    return names?.length > 0 ? names.join(", ") : `${matched.org_unit_ids.length} Plant(s)`;
  }
  return "All Plants (Global)";
}

function getRoleWarehouseScope(roleId, user, roles, warehouses) {
  const matched = roles?.find((r) => String(r.id) === String(roleId)) || user?.role;
  if (!matched) return "All Warehouses";
  if (matched.warehouses && matched.warehouses.length > 0) {
    return matched.warehouses.map((w) => w.warehouse_name || w.name || w.code).join(", ");
  }
  if (matched.warehouse_ids && matched.warehouse_ids.length > 0) {
    const names = warehouses
      ?.filter((w) => matched.warehouse_ids.includes(w.id) || matched.warehouse_ids.includes(w.warehouse_id))
      .map((w) => w.warehouse_name || w.name || w.code);
    return names?.length > 0 ? names.join(", ") : `${matched.warehouse_ids.length} Warehouse(s)`;
  }
  return "All Warehouses in Plant Scope";
}

export function UsersSection({
  working,
  users,
  roles,
  plants,
  warehouses = [],
  userForm,
  emptyUserForm,
  setUserForm,
  onPickUser,
  onSaveUser,
  onResendWelcome,
}) {
  const [viewMode, setViewMode] = useState("list"); // 'list' | 'profile' | 'create' | 'edit'
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [auditSummary, setAuditSummary] = useState(null);
  const [loadingAudit, setLoadingAudit] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (viewMode === "create" && !userForm.role_id && roles?.length === 1) {
      setUserForm((current) => ({
        ...current,
        role_id: String(roles[0].id),
      }));
    }
  }, [viewMode, userForm.role_id, roles, setUserForm]);

  const filteredUsers = useMemo(() => {
    return (users || []).filter((user) => matchesUserSearch(user, search));
  }, [users, search]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const paginatedUsers = useMemo(() => {
    return filteredUsers.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredUsers, page, pageSize]);

  useEffect(() => {
    if (viewMode ==="profile" && userForm.id !== null) {
      setLoadingAudit(true);
      api
        .get(`/admin/users/${userForm.id}/audit-logs`, { auth: true })
        .then((res) => {
          setAuditSummary(res || null);
        })
        .catch(() => {
          setAuditSummary(null);
        })
        .finally(() => setLoadingAudit(false));
    }
  }, [viewMode, userForm.id]);

  function handleOpenCreate() {
    setUserForm(emptyUserForm);
    setViewMode("create");
  }

  function handleOpenProfile(user) {
    onPickUser(user);
    setViewMode("profile");
  }

  function handleOpenEdit(user) {
    onPickUser(user);
    setViewMode("edit");
  }

  function handleBackToList() {
    setViewMode("list");
    setUserForm(emptyUserForm);
  }

  async function handleSave() {
    const success = await onSaveUser();
    if (success) {
      setViewMode("list");
      setUserForm(emptyUserForm);
    }
  }

  // 1. Render User Profile View
  if (viewMode === "profile" && userForm.id !== null) {
    const roleName = getRoleName(userForm.role_id, userForm, roles);
    const rolePlantScope = getRolePlantScope(userForm.role_id, userForm, roles, plants);
    const roleWarehouseScope = getRoleWarehouseScope(userForm.role_id, userForm, roles, warehouses);
    const createdBy = auditSummary?.created_by;
    const updatedBy = auditSummary?.updated_by;
    const historyList = auditSummary?.history || [];

    return (
      <div className="space-y-6">
        {/* Navigation & Action Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBackToList}
              className="h-9 gap-2 font-medium"
            >
              <ArrowLeft className="size-4" aria-hidden />
              
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                User Profile
              </h1>
              {/* <p className="text-xs text-muted-foreground">
                Viewing profile details and access account for {userForm.full_name}.
              </p> */}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onResendWelcome}
              disabled={working === "resend-welcome"}
              className="h-9 gap-1.5"
            >
              <Mail className="size-4" aria-hidden />
              {working === "resend-welcome" ? "Sending..." : "Resend Email"}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setViewMode("edit")}
              className="h-9 gap-1.5"
            >
              <Pencil className="size-4" aria-hidden />
              Edit Profile
            </Button>
          </div>
        </div>

        {/* Main Profile Details Card */}
        <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-[var(--app-shadow-surface)]">
          {/* Header Banner */}
          <div className="flex flex-col gap-6 border-b border-border/60 pb-6 md:flex-row md:items-center justify-between">
            <div className="flex items-center gap-5">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-bold text-primary border border-primary/20 shadow-inner">
                {getInitials(userForm.full_name)}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-bold text-foreground">
                    {userForm.full_name}
                  </h2>
                  <AdminStatusBadge active={userForm.is_active} />
                </div>
                <p className="text-sm text-muted-foreground">
                  @{userForm.username}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <AdminPillBadge tone="info">{roleName}</AdminPillBadge>
                  <span className="text-xs text-muted-foreground">
                    • Plant Scope: {rolePlantScope}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Profile Information Grid */}
          <div className="grid gap-6 pt-6 md:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <User className="size-4 text-primary" aria-hidden />
                Full Name
              </div>
              <p className="text-base font-medium text-foreground">
                {userForm.full_name || "—"}
              </p>
            </div>

            <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <User className="size-4 text-primary" aria-hidden />
                Username
              </div>
              <p className="text-base text-foreground">
                {userForm.username || "—"}
              </p>
            </div>

            <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Mail className="size-4 text-primary" aria-hidden />
                Email Address
              </div>
              <p className="text-base font-medium text-foreground">
                {userForm.email || "—"}
              </p>
            </div>

            <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Phone className="size-4 text-primary" aria-hidden />
                Phone Number
              </div>
              <p className="text-base font-medium text-foreground">
                {userForm.phone || "—"}
              </p>
            </div>

            <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Shield className="size-4 text-primary" aria-hidden />
                Assigned Role
              </div>
              <p className="text-base font-medium text-foreground">
                {roleName}
              </p>
            </div>

            <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Building2 className="size-4 text-primary" aria-hidden />
                Plant Scope (via Role)
              </div>
              <p className="text-base font-medium text-foreground">
                {rolePlantScope}
              </p>
            </div>

            <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Warehouse className="size-4 text-primary" aria-hidden />
                Warehouse Scope (via Role)
              </div>
              <p className="text-base font-medium text-foreground">
                {roleWarehouseScope}
              </p>
            </div>
          </div>
        </div>

        {/* Audit Metadata Cards: Created By & Modified By */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border/50 pb-2">
              <UserCheck className="size-4 text-emerald-600" aria-hidden />
              Created By
            </div>
            {createdBy ? (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {createdBy.actor_name}{""}
                  <span className="text-xs font-normal text-muted-foreground">
                    (@{createdBy.actor_username})
                  </span>
                </p>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden />
                  <span>{createdBy.display_time}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {loadingAudit ?"Loading creation details..." :"Created by System Administrator."}
              </p>
            )}
          </div>

          <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border/50 pb-2">
              <Pencil className="size-4 text-blue-600" aria-hidden />
              Last Modified By
            </div>
            {updatedBy ? (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {updatedBy.actor_name}{""}
                  <span className="text-xs font-normal text-muted-foreground">
                    (@{updatedBy.actor_username})
                  </span>
                </p>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden />
                  <span>{updatedBy.display_time}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {loadingAudit ?"Loading modification details..." :"No edits recorded yet."}
              </p>
            )}
          </div>
        </div>

        {/* User Account Audit Log Timeline */}
        <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <History className="size-5 text-primary" aria-hidden />
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Audit Trail
              </h2>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {historyList.length} {historyList.length === 1 ?"record" :"records"}
            </span>
          </div>

          {loadingAudit ? (
            <PageLoader className="min-h-32" />
          ) : (
            <div className="pt-2">
              <AuditLogTimeline items={historyList} emptyText="No audit logs captured for this user account yet." />
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. Render Full Page Form View for Create & Edit User
  if (viewMode ==="create" || (viewMode ==="edit" && userForm.id !== null)) {
    return (
      <div className="space-y-6">
        {/* Header with Back button */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBackToList}
              className="h-9 gap-2 font-medium"
            >
              <ArrowLeft className="size-4" aria-hidden />
              
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                {viewMode ==="edit"
                  ? `Edit User (${userForm.username || userForm.full_name})`
                  :"Create New User"}
              </h1>
              {/* <p className="text-xs text-muted-foreground">
                {viewMode ==="edit"
                  ? `Updating details and access permissions for ${userForm.full_name}.`
                  :"Add a new web user with role and plant access."}
              </p> */}
            </div>
          </div>
        </div>

        {/* Full-width Form Card */}
        <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-[var(--app-shadow-surface)]">
          <MasterFormGrid className="grid gap-6 md:grid-cols-2">
            <MasterField label="Full Name" required>
              <Input
                value={userForm.full_name}
                placeholder="Jane Doe"
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    full_name: event.target.value,
                  }))
                }
              />
            </MasterField>

            <MasterField label="Username" required>
              <Input
                value={userForm.username}
                placeholder="jdoe"
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    username: event.target.value,
                  }))
                }
              />
            </MasterField>

            <MasterField label="Phone" required>
              <Input
                value={userForm.phone}
                placeholder="e.g. 9876543210"
                maxLength={10}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g,"");
                  if (digits ==="" || (/^[6-9]/.test(digits) && digits.length <= 10)) {
                    setUserForm((current) => ({
                      ...current,
                      phone: digits,
                    }));
                  }
                }}
              />
            </MasterField>

            <MasterField label="Email" required>
              <Input
                type="email"
                value={userForm.email}
                placeholder="jane@company.com"
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
              />
            </MasterField>

            <MasterField label="Role" required>
              <select
                className={adminSelectClass}
                value={userForm.role_id}
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    role_id: event.target.value,
                  }))
                }
              >
                <option value="">Select a role</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </MasterField>

            <label className={`${adminSwitchRowClass} md:col-span-2`}>
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  Active Account
                </span>
                <span className="text-xs text-muted-foreground">
                  Inactive users cannot sign in to the workspace.
                </span>
              </span>
              <Switch
                checked={userForm.is_active}
                onCheckedChange={(checked) =>
                  setUserForm((current) => ({ ...current, is_active: checked }))
                }
              />
            </label>
          </MasterFormGrid>

          <MasterFormActions className="mt-8 flex flex-wrap items-center justify-between border-t border-border/60 pt-6">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                onClick={handleSave}
                disabled={working ==="save-user"}
                size="default"
              >
                {viewMode ==="edit" ? (
                  <UserPlus className="size-4" aria-hidden />
                ) : (
                  <Plus className="size-4" aria-hidden />
                )}
                {working ==="save-user"
                  ?"Saving..."
                  : viewMode ==="edit"
                    ?"Save"
                    :"Create User"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleBackToList}
              >
                Cancel
              </Button>
            </div>

            {viewMode ==="edit" ? (
              <Button
                type="button"
                variant="ghost"
                onClick={onResendWelcome}
                disabled={working ==="resend-welcome"}
              >
                {working ==="resend-welcome" ? (
                  <Send className="size-4" aria-hidden />
                ) : (
                  <Mail className="size-4" aria-hidden />
                )}
                {working ==="resend-welcome" ?"Sending..." :"Resend Email"}
              </Button>
            ) : null}
          </MasterFormActions>
        </div>
      </div>
    );
  }

  // 3. Render Full-Width List View for User Directory
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ListPageHeader
        title="Users"
        // description="Manage system users, role assignments, and plant access."
        actions={
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              {users.length} {users.length === 1 ?"user" :"users"}
            </span>
            <Button
              type="button"
              size="sm"
              onClick={handleOpenCreate}
              className="gap-1.5"
            >
              <Plus className="size-4" aria-hidden />
              Create User
            </Button>
          </div>
        }
      />

      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
          <div className="relative min-w-[14rem] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
              aria-hidden
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Name, Email, Username, Role, Plant Scope..."
              className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
            />
          </div>
        </div>

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>Name</AdminTableHeadCell>
              <AdminTableHeadCell>Email</AdminTableHeadCell>
              <AdminTableHeadCell>Username</AdminTableHeadCell>
              <AdminTableHeadCell>Role</AdminTableHeadCell>
              <AdminTableHeadCell>Plant Scope</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
              <AdminTableHeadCell className="w-28 text-right">
                Actions
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length ? (
              paginatedUsers.map((user, idx) => (
                <AdminTableBodyRow
                  key={user.id}
                  interactive={false}
                >
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {user.full_name}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {user.email || "—"}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {user.username}
                  </AdminTableCell>
                  <AdminTableCell>
                    {user.role?.name ? (
                      <AdminPillBadge tone="info">
                        {user.role.name}
                      </AdminPillBadge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {getRolePlantScope(user.role?.id || user.role_id, user, roles, plants)}
                  </AdminTableCell>
                  <AdminTableCell>
                    <AdminStatusBadge active={user.is_active} />
                  </AdminTableCell>
                  <AdminTableCell className="w-28 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1 px-2 text-xs font-medium"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenProfile(user);
                        }}
                      >
                        <Eye className="size-3.5" aria-hidden />
                        Profile
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 px-2.5 text-xs font-medium"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEdit(user);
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
              <AdminTableEmptyRow colSpan={8}>
                {users.length ?"No matching users found." :"No users created yet."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
        <AdminTablePagination
          page={page}
          totalPages={totalPages}
          total={filteredUsers.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </AdminDataTable>
    </div>
  );
}
