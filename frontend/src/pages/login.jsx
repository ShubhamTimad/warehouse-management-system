import { FormEvent, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { AUTH_BUTTON_CLASS, AUTH_INPUT_CLASS, AUTH_LABEL_CLASS, AUTH_PASSWORD_CLASS } from "@/components/auth/auth-field-styles";
import { AppAuthMarketingLayout } from "@/components/layout/app-auth-marketing-layout";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageLoader } from "@/components/ui/page-loader";
import { PasswordInput } from "@/components/ui/password-input";
import { useAuth } from "@/context/auth-context";
import { getLoginRoute, resolveAppRouteForUser } from "@/lib/login-target";

const LOGIN_COPY = {
  admin: {
    panelTitle: "Login",
    panelDescription: "",
    submitLabel: "Sign In",
  },
  workspace: {
    panelTitle: "Login",
    panelDescription: "",
    submitLabel: "Sign In",
  },
};

function withoutSpaces(value) {
  return String(value || "").replace(/\s/g, "");
}

function blockSpaceKey(event) {
  if (event.key === " " || event.code === "Space") {
    event.preventDefault();
  }
}

function readMessage(state) {
  if (!state || typeof state !== "object" || !("message" in state)) {
    return null;
  }
  return typeof state.message === "string" ? state.message : null;
}

function AuthLoading() {
  return <PageLoader fullScreen />;
}

function LoginFormPage({ target }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const copy = LOGIN_COPY[target];
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const message = useMemo(() => readMessage(location.state), [location.state]);

  if (auth.status === "loading") return <AuthLoading />;
  if (auth.status === "authenticated" && auth.user) {
    return <Navigate to={resolveAppRouteForUser(auth.user, target)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await auth.login(withoutSpaces(identifier), withoutSpaces(password), target);
      if (result.kind === "authenticated") {
        navigate(resolveAppRouteForUser(result.user, target), {
          replace: true,
        });
        return;
      }
      if (result.kind === "mfa-challenge") {
        navigate(
          `/mfa?mode=verify&target=${target}&challenge=${encodeURIComponent(result.challengeToken)}&expires=${result.expiresIn}`,
        );
        return;
      }
      navigate(
        `/mfa?mode=setup&target=${target}&setup=${encodeURIComponent(result.setupToken)}&expires=${result.expiresIn}`,
      );
    } catch (caught) {
      setIdentifier("");
      setPassword("");
      setError(caught instanceof Error ? caught.message : "Unable to Sign In.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppAuthMarketingLayout variant={target}>
      <AuthFormShell
        title="Login"
        footer={
          copy.helperHref && copy.helperLabel ? (
            <Link
              to={copy.helperHref}
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              {copy.helperLabel}
            </Link>
          ) : null
        }
      >
        {message ? (
          <Alert>
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="app-form-field">
            <Label htmlFor="identifier" className={AUTH_LABEL_CLASS}>
              Email or Username
            </Label>
            <Input
              id="identifier"
              value={identifier}
              onChange={(event) => setIdentifier(withoutSpaces(event.target.value))}
              onKeyDown={blockSpaceKey}
              placeholder="Enter Email or Username"
              autoComplete="username"
              className={AUTH_INPUT_CLASS}
              required
            />
          </div>

          <div className="app-form-field">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="password" className={AUTH_LABEL_CLASS}>
                Password
              </Label>
              <Link
                to={`/forgot-password?target=${target}`}
                className="text-[12px] sm:text-[13px] font-semibold text-primary underline-offset-2 hover:underline"
                tabIndex={-1}
              >
                Forgot Password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              value={password}
              onChange={(event) => setPassword(withoutSpaces(event.target.value))}
              onKeyDown={blockSpaceKey}
              placeholder="Enter Password"
              autoComplete="current-password"
              className={AUTH_PASSWORD_CLASS}
              required
            />
          </div>

          <Button
            type="submit"
            className={cn(AUTH_BUTTON_CLASS, "cursor-pointer")}
            disabled={submitting}
          >
            {submitting ? "Signing In..." : "Sign In"}
          </Button>
        </form>
      </AuthFormShell>
    </AppAuthMarketingLayout>
  );
}

export function LoginChooserPage() {
  const auth = useAuth();
  if (auth.status === "loading") return <AuthLoading />;
  if (auth.status === "authenticated" && auth.user) {
    return <Navigate to={resolveAppRouteForUser(auth.user)} replace />;
  }

  return (
    <AppAuthMarketingLayout variant="chooser">
      <AuthFormShell
        title="Choose Sign-in Method"
        description="Select the Portal That Matches Your Role."
      >
        <div className="space-y-3">
          <Link
            to={getLoginRoute("workspace")}
            className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 transition-colors hover:bg-primary/10"
          >
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground">
                Warehouse Operations
              </p>
              <p className="font-semibold text-foreground">
                Warehouse User Sign-In
              </p>
              <p className="text-xs text-muted-foreground">
                Receiving, putaway, transfers, issue, and inventory counts.
              </p>
            </div>
            <ArrowRight className="size-4 shrink-0 text-primary" />
          </Link>
          <Link
            to={getLoginRoute("admin")}
            className="flex items-center justify-between gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
          >
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground">
                Platform Administration
              </p>
              <p className="font-semibold text-foreground">Admin Sign-In</p>
              <p className="text-xs text-muted-foreground">
                Users, plants, warehouses, bins, and security policies.
              </p>
            </div>
            <ArrowRight className="size-4 shrink-0 text-primary" />
          </Link>
        </div>
      </AuthFormShell>
    </AppAuthMarketingLayout>
  );
}

export function AdminLoginPage() {
  return <LoginFormPage target="admin" />;
}

export function WorkspaceLoginPage() {
  return <LoginFormPage target="workspace" />;
}
