import { FormEvent, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { AppAuthMarketingLayout } from "@/components/layout/app-auth-marketing-layout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useAuth } from "@/context/auth-context";
import { getLoginRoute, resolveAppRouteForUser } from "@/lib/login-target";

const LOGIN_COPY = {
  admin: {
    panelTitle: "Welcome Back!",
    panelDescription: "Please sign in to your account",
    submitLabel: "Sign In",
  },
  workspace: {
    panelTitle: "Welcome Back!",
    panelDescription: "Please sign in to your account",
    submitLabel: "Sign In",
  },
};

function readMessage(state) {
  if (!state || typeof state !== "object" || !("message" in state)) {
    return null;
  }
  return typeof state.message === "string" ? state.message : null;
}

function AuthLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">Preparing sign-in...</p>
    </div>
  );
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
      const result = await auth.login(identifier.trim(), password, target);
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
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppAuthMarketingLayout variant={target}>
      <AuthFormShell
        title={copy.panelTitle}
        description={copy.panelDescription}
        footer={
          <Link
            to={copy.helperHref}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {copy.helperLabel}
          </Link>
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
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <Label htmlFor="identifier" className="text-xs font-semibold text-slate-600">
              Email or Username
            </Label>
            <Input
              id="identifier"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="Enter email or username"
              autoComplete="username"
              className="h-11 rounded-lg border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              required
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="password" className="text-xs font-semibold text-slate-600">
              Password
            </Label>
            <PasswordInput
              id="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="h-11 rounded-lg border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              required
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                className="size-4 rounded border-slate-300 text-[#1d6bf3] focus:ring-[#1d6bf3]"
              />
              Remember me
            </label>
            <Link
              to={`/forgot-password?target=${target}`}
              className="text-xs font-semibold text-[#1d6bf3] hover:underline"
            >
              Forgot Password?
            </Link>
          </div>

          <Button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#1d6bf3] hover:bg-[#1557d0] text-white font-semibold shadow-xs text-sm"
            disabled={submitting}
          >
            {submitting ? "Signing in..." : copy.submitLabel}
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
        title="Choose Sign-In Method"
        description="Select the portal that matches your role."
      >
        <div className="space-y-3">
          <Link
            to={getLoginRoute("workspace")}
            className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 transition-colors hover:bg-primary/10"
          >
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Warehouse operations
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
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Platform administration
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
