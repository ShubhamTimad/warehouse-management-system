import type { FlattenedPermissionRow } from "../utils";

interface PermissionsSectionProps {
  working: string | null;
  permissionRows: FlattenedPermissionRow[];
  onSyncPermissions: () => void;
}

export function PermissionsSection({
  working,
  permissionRows,
  onSyncPermissions,
}: PermissionsSectionProps) {
  return (
    <section className="content-grid">
      <article className="panel-card">
        <div className="panel-head">
          <h2>Permission catalog</h2>
          <button
            type="button"
            className="primary-button"
            onClick={onSyncPermissions}
            disabled={working === "sync-permissions"}
          >
            {working === "sync-permissions" ? "Syncing..." : "Sync catalog"}
          </button>
        </div>

        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Module</th>
                <th>Tab</th>
                <th>Code</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {permissionRows.map((permission) => (
                <tr key={permission.code}>
                  <td>{permission.moduleTitle}</td>
                  <td>{permission.tabTitle}</td>
                  <td>{permission.code}</td>
                  <td>{permission.description ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
