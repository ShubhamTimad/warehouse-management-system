import { Mail, Plus, RotateCcw, Send, UserPlus } from "lucide-react";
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
import {
  MasterField,
  MasterFormActions,
  MasterFormGrid,
} from "@/features/admin/components/master-setup-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableHeader } from "@/components/ui/table";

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
  const isEditing = userForm.id !== null;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <AdminPanel
        title="User directory"
        description="Select a row to edit an existing user."
        headerActions={
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              {users.length} {users.length === 1 ? "user" : "users"}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setUserForm(emptyUserForm)}
            >
              <Plus className="size-4" aria-hidden />
              New user
            </Button>
          </div>
        }
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Name</AdminTableHeadCell>
              <AdminTableHeadCell>Username</AdminTableHeadCell>
              <AdminTableHeadCell>Role</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Status
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {users.length ? (
              users.map((user) => (
                <tr
                  key={user.id}
                  data-state={userForm.id === user.id ? "selected" : undefined}
                  className="cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/40 data-[state=selected]:bg-primary/5"
                  onClick={() => onPickUser(user)}
                >
                  <AdminTableCell>
                    <AdminTablePrimaryCell
                      primary={user.full_name}
                      secondary={user.email ?? user.phone ?? undefined}
                    />
                  </AdminTableCell>
                  <AdminTableCell className="text-muted-foreground">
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
                  <AdminTableCell className="text-right">
                    <AdminStatusBadge active={user.is_active} />
                  </AdminTableCell>
                </tr>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={5}>
                No users created yet.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminPanel>

      <AdminPanel
        title={isEditing ? "Edit user" : "Create user"}
        description={
          isEditing
            ? "Update the selected user's details and access."
            : "Add a new web user with role and plant access."
        }
        contentClassName="p-5"
      >
        <MasterFormGrid>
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
                Active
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

        <MasterFormActions>
          <Button
            type="button"
            onClick={onSaveUser}
            disabled={working === "save-user"}
          >
            {isEditing ? (
              <UserPlus className="size-4" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            {working === "save-user"
              ? "Saving..."
              : isEditing
                ? "Save user"
                : "Create user"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setUserForm(emptyUserForm)}
          >
            <RotateCcw className="size-4" aria-hidden />
            Reset
          </Button>
          {isEditing ? (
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
              {working === "resend-welcome" ? "Sending..." : "Resend welcome"}
            </Button>
          ) : null}
        </MasterFormActions>
      </AdminPanel>
    </div>
  );
}
