import { Link } from "react-router-dom";
import { useAuth } from "../context/auth-context";

export function UnauthorizedPage() {
  const auth = useAuth();

  return (
    <main className="screen-center">
      <section className="auth-panel narrow-panel">
        <div className="brand-lockup">
          <span className="brand-chip">Access</span>
          <div>
            <h2>No Application Permissions Assigned</h2>
            <p>
              Your account authenticated successfully, but it does not currently have access to the
              Admin Portal or the Warehouse Workspace.
            </p>
          </div>
        </div>

        <div className="inline-note">
          Ask an administrator to assign roles with either admin permissions or `warehouse_ops.*`
          permissions.
        </div>

        <div className="action-row">
          <Link className="secondary-button" to="/login">
            Choose Sign-In
          </Link>
          <button type="button" className="ghost-button" onClick={() => auth.logout()}>
            Sign Out
          </button>
        </div>
      </section>
    </main>
  );
}
