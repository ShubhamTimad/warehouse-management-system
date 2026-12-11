import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { AppAuthMarketingLayout } from "@/components/layout/app-auth-marketing-layout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/auth-context";
import {
  getLoginRoute,
  parseLoginTarget,
  resolveAppRouteForUser,
} from "@/lib/login-target";

export function MfaPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const mode = params.get("mode");
  const target = parseLoginTarget(params.get("target"));
  const challengeToken = params.get("challenge") ?? "";
  const setupToken = params.get("setup") ?? "";

  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(mode === "setup");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (mode !== "setup" || !setupToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    auth
      .initMfaSetup(setupToken)
      .then((result) => {
        setMessage(
          `Add the authenticator entry for ${result.account_name}. Then enter the generated OTP below to finish setup.`,
        );
      })
      .catch((caught) => {
        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to start MFA setup.",
        );
      })
      .finally(() => setLoading(false));
  }, [auth, mode, setupToken]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "verify") {
        const user = await auth.verifyMfa(challengeToken, otp);
        navigate(resolveAppRouteForUser(user, target), { replace: true });
        return;
      }
      await auth.completeMfaSetup(setupToken, otp);
      navigate(getLoginRoute(target), {
        replace: true,
        state: { message: "MFA Setup Completed. Sign in Again to Continue." },
      });
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to Verify OTP.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppAuthMarketingLayout variant={target}>
      <AuthFormShell
        title={mode === "setup" ? "Complete MFA Setup" : "Verify OTP"}
        description={
          mode === "setup"
            ? `Finish TOTP enrollment before returning to the ${target === "admin" ? "admin portal" : "warehouse workspace"}.`
            : `Enter the one-time password for the ${target === "admin" ? "admin portal" : "warehouse workspace"}.`
        }
      >
        {loading ? (
          <Alert>
            <AlertDescription>Preparing MFA Challenge...</AlertDescription>
          </Alert>
        ) : null}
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
          <div className="space-y-2">
            <Label htmlFor="otp">One-Time Password</Label>
            <Input
              id="otp"
              value={otp}
              onChange={(event) => setOtp(event.target.value)}
              placeholder="123456"
              inputMode="numeric"
              className="h-11 text-center font-mono tracking-[0.35em]"
              minLength={6}
              maxLength={12}
              required
            />
          </div>
          <Button
            type="submit"
            className="h-11 w-full"
            disabled={submitting || loading}
          >
            {submitting ? "Verifying..." : "Continue"}
          </Button>
        </form>
      </AuthFormShell>
    </AppAuthMarketingLayout>
  );
}
