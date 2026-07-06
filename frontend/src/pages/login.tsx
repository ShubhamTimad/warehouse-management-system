import { FormEvent, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/auth-context";
import {
  getLoginRoute,
  type LoginTarget,
  resolveAppRouteForUser,
} from "../lib/login-target";

const PROJECT_NAME = "Warehouse Management System";
const PRODUCT_CODE = "WMSD";

const LOGIN_COPY: Record<
  LoginTarget,
  {
    roleLabel: string;
    panelTitle: string;
    submitLabel: string;
    helperLabel: string;
    helperHref: string;
    // showcaseTitle: string;
    // showcaseBody: string;
  }
> = {
  admin: {
    roleLabel: "Admin Login",
    panelTitle: "Administrator Sign In",
    submitLabel: "Sign In",
    helperLabel: "Warehouse User Sign-In",
    helperHref: getLoginRoute("workspace"),
    // showcaseTitle: "Control warehouse masters, security, and process design from one blue command center.",
    // showcaseBody:
      // "Configure users, plants, warehouses, bins, and policies with the same visual system used across operations.",
  },
  workspace: {
    roleLabel: "User Login",
    panelTitle: "Warehouse Sign In",
    submitLabel: "Sign In",
    helperLabel: "Administrator Sign-In",
    helperHref: getLoginRoute("admin"),
    // showcaseTitle: "Run receiving, label print, putaway, issue, and stock movements in one warehouse workspace.",
    // showcaseBody:
      // "Keep GR, putaway, transfer, issue, and inventory count flows on a clean white-blue interface built for daily operations.",
  },
};

function readMessage(state: unknown): string | null {
  if (!state || typeof state !== "object" || !("message" in state)) {
    return null;
  }

  return typeof state.message === "string" ? state.message : null;
}

function LoginFormPage({ target }: { target: LoginTarget }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const copy = LOGIN_COPY[target];
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const message = useMemo(() => readMessage(location.state), [location.state]);

  if (auth.status === "loading") {
    return (
      <main className="screen-center">
        <div className="loading-panel">
          <span className="dot-pulse" />
          <p>Preparing sign-in...</p>
        </div>
      </main>
    );
  }

  if (auth.status === "authenticated" && auth.user) {
    return <Navigate to={resolveAppRouteForUser(auth.user, target)} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await auth.login(identifier.trim(), password);

      if (result.kind === "authenticated") {
        navigate(resolveAppRouteForUser(result.user, target), { replace: true });
        return;
      }

      if (result.kind === "mfa-challenge") {
        navigate(
          `/mfa?mode=verify&target=${target}&challenge=${encodeURIComponent(result.challengeToken)}&expires=${result.expiresIn}`,
        );
        return;
      }

      navigate(`/mfa?mode=setup&target=${target}&setup=${encodeURIComponent(result.setupToken)}&expires=${result.expiresIn}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={`login-shell login-shell--${target}`}>
      <section className={`login-showcase login-showcase--${target}`}>
        <div className="login-showcase-inner">
          <div className="login-brand-lockup">
            <div className="login-project-mark">WM</div>
            <div className="login-brand-copy">
              <strong>{PRODUCT_CODE}</strong>
              <span>{PROJECT_NAME}</span>
            </div>
          </div>

          <div className="login-showcase-copy">
            <span className="login-showcase-pill">{copy.roleLabel}</span>
            {/* <h1>{copy.showcaseTitle}</h1> */}
            {/* <p>{copy.showcaseBody}</p> */}
          </div>

          <div className="login-showcase-grid">
            <article className="login-showcase-card">
              <span>Goods Receipt</span>
              <strong>GR to Putaway</strong>
              {/* <p>Receive material, print labels, and hand off directly into putaway tasks.</p> */}
            </article>
            <article className="login-showcase-card">
              <span>Warehouse Control</span>
              <strong>Live Bin Operations</strong>
              {/* <p>Track transfers, issue movements, and inventory counts from the same workspace shell.</p> */}
            </article>
            <article className="login-showcase-card">
              <span>Master Data</span>
              <strong>Plants to Bins</strong>
              {/* <p>Maintain warehouses, storage structures, and users with a common app theme.</p> */}
            </article>
          </div>
        </div>
      </section>

      <section className="login-card-wrap">
        <div className="login-card">
          <div className="login-card-brand">
            <span className="login-role-pill">{copy.roleLabel}</span>
            <strong>{copy.panelTitle}</strong>
            <h2>Sign in to continue into the {target === "admin" ? "administration console" : "warehouse workspace"}.</h2>
          </div>

          {message ? <div className="inline-note">{message}</div> : null}
          {error ? <div className="form-error">{error}</div> : null}

          <form className="auth-form login-form" onSubmit={handleSubmit}>
            <label>
              <span>Email or Username</span>
              <input
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder="you@example.com or username"
                autoComplete="username"
                required
              />
            </label>

            <label>
              <div className="login-label-row">
                <span>Password</span>
              </div>
              <div className="login-password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="login-visibility-button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            <button type="submit" className="primary-button login-submit-button" disabled={submitting}>
              {submitting ? "Signing in..." : copy.submitLabel}
            </button>
          </form>

          <div className="login-card-footer">
            <Link className="login-switch-link" to={copy.helperHref}>
              {copy.helperLabel}
            </Link>
            <Link className="login-switch-link" to="/login">
              Change Sign-In Type
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export function LoginChooserPage() {
  const auth = useAuth();

  if (auth.status === "loading") {
    return (
      <main className="screen-center">
        <div className="loading-panel">
          <span className="dot-pulse" />
          <p>Preparing sign-in...</p>
        </div>
      </main>
    );
  }

  if (auth.status === "authenticated" && auth.user) {
    return <Navigate to={resolveAppRouteForUser(auth.user)} replace />;
  }

  return (
    <main className="login-shell login-shell--chooser">
      <section className="login-showcase login-showcase--chooser">
        <div className="login-showcase-inner">
          <div className="login-brand-lockup">
            <div className="login-project-mark">WM</div>
            <div className="login-brand-copy">
              <strong>{PRODUCT_CODE}</strong>
              <span>{PROJECT_NAME}</span>
            </div>
          </div>

          <div className="login-showcase-copy">
            <span className="login-showcase-pill">Select Sign-In</span>
            {/* <h1>One product theme for warehouse operations and administration.</h1>
            <p>Use the same white-blue interface for daily warehouse execution and master-data control.</p> */}
          </div>
        </div>
      </section>

      <section className="login-card-wrap">
        <div className="login-card login-card--chooser">
          <div className="login-card-brand">
            <span className="login-role-pill">Select Sign-In</span>
            <strong>{PROJECT_NAME}</strong>
            <h2>Choose Sign-In Method</h2>
          </div>

          <div className="login-choice-stack">
            <Link className="primary-button login-submit-button" to={getLoginRoute("workspace")}>
              Warehouse User Sign-In
            </Link>
            <Link className="secondary-button login-choice-secondary" to={getLoginRoute("admin")}>
              Admin Sign-In
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export function AdminLoginPage() {
  return <LoginFormPage target="admin" />;
}

export function WorkspaceLoginPage() {
  return <LoginFormPage target="workspace" />;
}
