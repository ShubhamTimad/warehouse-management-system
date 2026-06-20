import type { AuthPolicyPublic, PermissionCatalogPublic, SessionIdleSettingsPublic } from "../../../types/api";

interface OverviewSectionProps {
  usersCount: number;
  rolesCount: number;
  permissionCatalog: PermissionCatalogPublic;
  plantsCount: number;
  authPolicy: AuthPolicyPublic;
  sessionIdle: SessionIdleSettingsPublic;
}

export function OverviewSection({
  usersCount,
  rolesCount,
  permissionCatalog,
  plantsCount,
  authPolicy,
  sessionIdle,
}: OverviewSectionProps) {
  return (
    <section className="content-grid two-column">
      <article className="panel-card metric-grid">
        <div className="metric-card">
          <span>Total users</span>
          <strong>{usersCount}</strong>
        </div>
        <div className="metric-card">
          <span>Roles</span>
          <strong>{rolesCount}</strong>
        </div>
        <div className="metric-card">
          <span>Permission groups</span>
          <strong>{permissionCatalog.modules.length}</strong>
        </div>
        <div className="metric-card">
          <span>Plants</span>
          <strong>{plantsCount}</strong>
        </div>
      </article>

      <article className="panel-card">
        <div className="panel-head">
          <h2>Current security posture</h2>
        </div>
        <div className="kv-grid">
          <div>
            <span>Password login</span>
            <strong>{authPolicy.password_enabled ? "Enabled" : "Disabled"}</strong>
          </div>
          <div>
            <span>MFA</span>
            <strong>{authPolicy.mfa_enabled ? "Enabled" : "Disabled"}</strong>
          </div>
          <div>
            <span>Captcha</span>
            <strong>{authPolicy.captcha_enabled ? "Enabled" : "Disabled"}</strong>
          </div>
          <div>
            <span>Idle timeout</span>
            <strong>{sessionIdle.idle_timeout_minutes} minutes</strong>
          </div>
        </div>
      </article>

      <article className="panel-card">
        <div className="panel-head">
          <h2>Reference alignment</h2>
        </div>
        <p className="muted-copy">
          This React admin panel is intentionally separated from the warehouse-user workspace,
          matching the current system analysis and the requirement to keep roles, permissions, users,
          and settings out of the execution UI.
        </p>
      </article>
    </section>
  );
}
