import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { AppAuthMarketingLayout } from "@/components/layout/app-auth-marketing-layout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!token) {
      setError("Invalid or missing reset token. Please request a new password reset link.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please verify your entries.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await api.post("/auth/reset-password", {
        token,
        new_password: password,
      });
      setSuccess(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Failed to reset password. The link may have expired or is invalid."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AppAuthMarketingLayout variant="workspace">
        <AuthFormShell
          title="Invalid Reset Link"
          description="The password reset link is invalid or incomplete."
        >
          <div className="space-y-4 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <ShieldAlert className="size-7" />
            </div>
            <p className="text-sm text-muted-foreground">
              This link is missing a valid reset token. Please request a new link.
            </p>
            <Link to="/forgot-password">
              <Button className="w-full">Request New Reset Link</Button>
            </Link>
          </div>
        </AuthFormShell>
      </AppAuthMarketingLayout>
    );
  }

  return (
    <AppAuthMarketingLayout variant="workspace">
      <AuthFormShell
        title="Set New Password"
        description="Please choose a strong password for your account."
      >
        {success ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="size-7" />
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-semibold text-foreground">
                Password Reset Successfully!
              </h3>
              <p className="text-sm text-muted-foreground">
                Your password has been updated. You can now sign in with your new credentials.
              </p>
            </div>

            <div className="pt-2">
              <Link to="/workspace/login">
                <Button className="w-full">Sign In Now</Button>
              </Link>
            </div>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="password">New Password</Label>
              <PasswordInput
                id="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                className="h-11"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <PasswordInput
                id="confirmPassword"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter new password"
                className="h-11"
                required
              />
            </div>

            <Button type="submit" className="h-11 w-full gap-2" disabled={submitting}>
              <KeyRound className="size-4" />
              {submitting ? "Updating Password..." : "Reset Password"}
            </Button>
          </form>
        )}
      </AuthFormShell>
    </AppAuthMarketingLayout>
  );
}
