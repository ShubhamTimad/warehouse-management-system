import { useMemo, useState } from "react";
import { ArrowLeft, Mail, Pencil, Plus, RotateCcw, Search, Send, UserPlus } from "lucide-react";
import {
  AdminPanel,
  AdminPillBadge,
  AdminStatusBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  AdminTablePrimaryCell,
  adminSelectClass,
  adminSwitchRowClass,
} from "@/components/layout/admin-ui";
import { AdminDataTable, ListPageHeader } from "@/components/layout/list-page-ui";
import {
  MasterField,
  MasterFormActions,
  MasterFormGrid,
} from "@/features/admin/components/master-setup-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableHeader } from "@/components/ui/table";

function matchesUserSearch(user, query) {
  const norm = query.trim().toLowerCase();
  if (!norm) return true;
  return (
    user.full_name?.toLowerCase().includes(norm) ||
    user.username?.toLowerCase().includes(norm) ||
    user.email?.toLowerCase().includes(norm) ||
    user.phone?.toLowerCase().includes(norm) ||
    user.role?.name?.toLowerCase().includes(norm) ||
    user.org_unit?.name?.toLowerCase().includes(norm)
  );
}

export function UsersSection({
  working,
  users,
  roles,
  plants,
  userForm,
  emptyUserForm,
  setUserForm,
  onPickUser,
  onSaveUser,
  onResendWelcome,
}) {
  const [viewMode, setViewMode] = useState("list"); // 'list' | 'create' | 'edit'
  const [search, setSearch] = useState("");

  const isEditing = viewMode === "edit" || userForm.id !== null;

  const filteredUsers = useMemo(() => {
    return (users || []).filter((user) => matchesUserSearch(user, search));
  }, [users, search]);

  function handleOpenCreate() {
    setUserForm(emptyUserForm);
    setViewMode("create");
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
    }
  }

  // Render Full Page Form View for Create & Edit User
  if (viewMode === "create" || (viewMode === "edit" && userForm.id !== null)) {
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
              Back to Users
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                {viewMode === "edit"
                  ? `Edit User (${userForm.username || userForm.full_name})`
                  : "Create New User"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {viewMode === "edit"
                  ? `Updating details and access permissions for ${userForm.full_name}.`
                  : "Add a new web user with role and plant access."}
              </p>
            </div>
          </div>
        </div>

        {/* Full-width Form Card */}
        <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-[var(--app-shadow-surface)]">
          <MasterFormGrid className="grid gap-6 md:grid-cols-2">
            <MasterField label="Full name" required>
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
                  const digits = event.target.value.replace(/\D/g, "");
                  if (digits === "" || (/^[6-9]/.test(digits) && digits.length <= 10)) {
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

            <MasterField label="Plant" required>
              <select
                className={adminSelectClass}
                value={userForm.org_unit_id}
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    org_unit_id: event.target.value,
                  }))
                }
              >
                <option value="">Select a plant</option>
                {plants.map((plant) => (
                  <option key={plant.id} value={plant.id}>
                    {plant.name} ({plant.code})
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
                disabled={working === "save-user"}
                size="default"
              >
                {viewMode === "edit" ? (
                  <UserPlus className="size-4" aria-hidden />
                ) : (
                  <Plus className="size-4" aria-hidden />
                )}
                {working === "save-user"
                  ? "Saving..."
                  : viewMode === "edit"
                    ? "Save User Changes"
                    : "Create User"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleBackToList}
              >
                Cancel
              </Button>
            </div>

            {viewMode === "edit" ? (
              <Button
                type="button"
                variant="ghost"
                onClick={onResendWelcome}
                disabled={working === "resend-welcome"}
              >
                {working === "resend-welcome" ? (
                  <Send className="size-4" aria-hidden />
                ) : (
                  <Mail className="size-4" aria-hidden />
                )}
                {working === "resend-welcome" ? "Sending..." : "Resend Welcome Email"}
              </Button>
            ) : null}
          </MasterFormActions>
        </div>
      </div>
    );
  }

  // Render Full-Width List View for User Directory
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ListPageHeader
        title="Users"
        description="Manage system users, role assignments, and plant access."
        actions={
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              {users.length} {users.length === 1 ? "user" : "users"}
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
              placeholder="Search user by name, username, email, role, or plant..."
              className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
            />
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {filteredUsers.length === users.length
              ? `${users.length} records`
              : `${filteredUsers.length} / ${users.length}`}
          </span>
        </div>

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Name</AdminTableHeadCell>
              <AdminTableHeadCell>Username</AdminTableHeadCell>
              <AdminTableHeadCell>Role</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Actions
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length ? (
              filteredUsers.map((user) => (
                <tr
                  key={user.id}
                  className="cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/40"
                  onClick={() => handleOpenEdit(user)}
                >
                  <AdminTableCell>
                    <AdminTablePrimaryCell
                      primary={user.full_name}
                      secondary={user.email ?? user.phone ?? undefined}
                    />
                  </AdminTableCell>
                  <AdminTableCell className="text-muted-foreground font-mono text-xs">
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
                  <AdminTableCell>
                    {user.org_unit?.name ? (
                      <span className="text-foreground">
                        {user.org_unit.name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell>
                    <AdminStatusBadge active={user.is_active} />
                  </AdminTableCell>
                  <AdminTableCell className="text-right">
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
                  </AdminTableCell>
                </tr>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                {users.length ? "No matching users found." : "No users created yet."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
