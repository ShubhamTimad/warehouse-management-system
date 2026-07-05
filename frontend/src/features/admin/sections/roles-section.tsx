import type { Dispatch, SetStateAction } from "react";
import type { OrgUnitPublic, PermissionCatalogPublic, RoleListItem } from "../../../types/api";
import type { RoleFormState } from "../types";

interface RolesSectionProps {
  working: string | null;
  roles: RoleListItem[];
  plants: OrgUnitPublic[];
  permissionCatalog: PermissionCatalogPublic;
  roleForm: RoleFormState;
  emptyRoleForm: RoleFormState;
  setRoleForm: Dispatch<SetStateAction<RoleFormState>>;
  onPickRole: (roleId: number) => void;
  onSaveRole: () => void;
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
}: RolesSectionProps) {
  return (
    <section className="content-grid two-column">
      <article className="panel-card">
        <div className="panel-head">
          <h2>Role library</h2>
          <button type="button" className="secondary-button" onClick={() => setRoleForm(emptyRoleForm)}>
            New role
          </button>
        </div>
        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Plant scope</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr
                  key={role.id}
                  className={roleForm.id === role.id ? "selected-row" : ""}
                  onClick={() => onPickRole(role.id)}
                >
                  <td>{role.name}</td>
                  <td>{role.description ?? "-"}</td>
                  <td>{role.org_unit_ids.length ? role.org_unit_ids.length : "All plants"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <article className="panel-card form-card">
        <div className="panel-head">
          <h2>{roleForm.id ? "Edit role" : "Create role"}</h2>
        </div>

        <div className="form-grid">
          <label>
            <span>Name</span>
            <input
              value={roleForm.name}
              onChange={(event) => setRoleForm((current) => ({ ...current, name: event.target.value }))}
            />
          </label>
          <label className="full-span">
            <span>Description</span>
            <textarea
              rows={4}
              value={roleForm.description}
              onChange={(event) =>
                setRoleForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          </label>
          <label className="full-span">
            <span>Plant scope</span>
            <div className="checkbox-grid">
              {plants.map((plant) => (
                <label key={plant.id} className="check-pill">
                  <input
                    type="checkbox"
                    checked={roleForm.org_unit_ids.includes(plant.id)}
                    onChange={(event) =>
                      setRoleForm((current) => ({
                        ...current,
                        org_unit_ids: event.target.checked
                          ? [...current.org_unit_ids, plant.id]
                          : current.org_unit_ids.filter((orgUnitId) => orgUnitId !== plant.id),
                      }))
                    }
                  />
                  <span>{plant.code}</span>
                </label>
              ))}
            </div>
          </label>
          <label className="full-span">
            <span>Permissions</span>
            <div className="permission-groups">
              {permissionCatalog.modules.map((module) => (
                <article key={module.key} className="permission-group">
                  <h3>{module.title}</h3>
                  {module.tabs.map((tab) => (
                    <div key={`${module.key}-${tab.key}`} className="permission-cluster">
                      <span>{tab.title}</span>
                      <div className="checkbox-grid">
                        {tab.permissions
                          .filter((permission) => permission.id !== null)
                          .map((permission) => (
                            <label key={permission.code} className="check-pill">
                              <input
                                type="checkbox"
                                checked={roleForm.permission_ids.includes(permission.id as number)}
                                onChange={(event) =>
                                  setRoleForm((current) => ({
                                    ...current,
                                    permission_ids: event.target.checked
                                      ? [...current.permission_ids, permission.id as number]
                                      : current.permission_ids.filter(
                                          (permissionId) => permissionId !== permission.id,
                                        ),
                                  }))
                                }
                              />
                              <span>{permission.code}</span>
                            </label>
                          ))}
                      </div>
                    </div>
                  ))}
                </article>
              ))}
            </div>
          </label>
        </div>

        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={onSaveRole}
            disabled={working === "save-role"}
          >
            {working === "save-role" ? "Saving..." : roleForm.id ? "Save role" : "Create role"}
          </button>
          <button type="button" className="secondary-button" onClick={() => setRoleForm(emptyRoleForm)}>
            Reset
          </button>
        </div>
      </article>
    </section>
  );
}
