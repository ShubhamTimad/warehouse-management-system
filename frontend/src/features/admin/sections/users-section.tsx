import type { Dispatch, SetStateAction } from "react";
import type { OrgUnitPublic, RoleListItem, UserPublic } from "../../../types/api";
import type { UserFormState } from "../types";

interface UsersSectionProps {
  working: string | null;
  users: UserPublic[];
  roles: RoleListItem[];
  plants: OrgUnitPublic[];
  userForm: UserFormState;
  emptyUserForm: UserFormState;
  setUserForm: Dispatch<SetStateAction<UserFormState>>;
  onPickUser: (user: UserPublic) => void;
  onSaveUser: () => void;
  onResendWelcome: () => void;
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
}: UsersSectionProps) {
  return (
    <section className="content-grid two-column">
      <article className="panel-card">
        <div className="panel-head">
          <h2>User directory</h2>
          <button type="button" className="secondary-button" onClick={() => setUserForm(emptyUserForm)}>
            New user
          </button>
        </div>
        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Role</th>
                <th>Plant</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr
                  key={user.id}
                  className={userForm.id === user.id ? "selected-row" : ""}
                  onClick={() => onPickUser(user)}
                >
                  <td>{user.full_name}</td>
                  <td>{user.username}</td>
                  <td>{user.role?.name ?? "-"}</td>
                  <td>{user.org_unit?.name ?? "-"}</td>
                  <td>{user.is_active ? "Active" : "Inactive"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <article className="panel-card form-card">
        <div className="panel-head">
          <h2>{userForm.id ? "Edit user" : "Create user"}</h2>
        </div>

        <div className="form-grid">
          <label>
            <span>Full name</span>
            <input
              value={userForm.full_name}
              onChange={(event) =>
                setUserForm((current) => ({ ...current, full_name: event.target.value }))
              }
            />
          </label>
          <label>
            <span>Username</span>
            <input
              value={userForm.username}
              onChange={(event) =>
                setUserForm((current) => ({ ...current, username: event.target.value }))
              }
            />
          </label>
          <label>
            <span>Phone</span>
            <input
              value={userForm.phone}
              onChange={(event) => setUserForm((current) => ({ ...current, phone: event.target.value }))}
            />
          </label>
          <label>
            <span>Email</span>
            <input
              value={userForm.email}
              onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))}
            />
          </label>
          <label>
            <span>Role</span>
            <select
              value={userForm.role_id}
              onChange={(event) => setUserForm((current) => ({ ...current, role_id: event.target.value }))}
            >
              <option value="">Select a role</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Plant</span>
            <select
              value={userForm.org_unit_id}
              onChange={(event) => setUserForm((current) => ({ ...current, org_unit_id: event.target.value }))}
            >
              <option value="">Select a plant</option>
              {plants.map((plant) => (
                <option key={plant.id} value={plant.id}>
                  {plant.name} ({plant.code})
                </option>
              ))}
            </select>
          </label>
          <label className="toggle-field">
            <span>Active</span>
            <input
              type="checkbox"
              checked={userForm.is_active}
              onChange={(event) =>
                setUserForm((current) => ({ ...current, is_active: event.target.checked }))
              }
            />
          </label>
        </div>

        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={onSaveUser}
            disabled={working === "save-user"}
          >
            {working === "save-user" ? "Saving..." : userForm.id ? "Save user" : "Create user"}
          </button>
          <button type="button" className="secondary-button" onClick={() => setUserForm(emptyUserForm)}>
            Reset
          </button>
          {userForm.id ? (
            <button
              type="button"
              className="ghost-button"
              onClick={onResendWelcome}
              disabled={working === "resend-welcome"}
            >
              {working === "resend-welcome" ? "Sending..." : "Resend welcome"}
            </button>
          ) : null}
        </div>
      </article>
    </section>
  );
}
