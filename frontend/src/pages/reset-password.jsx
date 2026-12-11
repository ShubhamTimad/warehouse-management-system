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
      setError("Invalid or Missing Reset Token. Please Request a New Password Reset Link.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords Do Not Match. Please Verify Your Entries.");
      return;
    }

    if (password.length < 8) {
      setError("Password Must Be at Least 8 Characters Long.");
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
          description="The Password Reset Link Is Invalid or Incomplete."
        >
          <div className="space-y-4 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--status-danger)_12%,transparent)] text-status-danger">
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
        description="Please Choose a Strong Password for Your Account."
      >
        {success ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-status-success">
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
                <Button className="w-full">Sign in Now</Button>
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
                placeholder="At Least 8 Characters"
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
                placeholder="Re-Enter New Password"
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
