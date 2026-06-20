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
            <h2>No application permissions assigned</h2>
            <p>
              Your account authenticated successfully, but it does not currently have access to the
              admin portal or the warehouse workspace.
            </p>
          </div>
        </div>

        <div className="inline-note">
          Ask an administrator to assign roles with either admin permissions or `warehouse_ops.*`
          permissions.
        </div>

        <div className="action-row">
          <Link className="secondary-button" to="/login">
            Choose sign-in
          </Link>
          <button type="button" className="ghost-button" onClick={() => auth.logout()}>
            Sign out
          </button>
        </div>
      </section>
    </main>
  );
}
