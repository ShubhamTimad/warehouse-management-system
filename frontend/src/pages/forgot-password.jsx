import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { AUTH_BUTTON_CLASS, AUTH_INPUT_CLASS, AUTH_LABEL_CLASS } from "@/components/auth/auth-field-styles";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { AppAuthMarketingLayout } from "@/components/layout/app-auth-marketing-layout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const target = searchParams.get("target") || "workspace";
  const loginRoute = target === "admin" ? "/admin/login" : "/workspace/login";

  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);
  const [error, setError] = useState(null);

  async function onSubmit(event) {
    event.preventDefault();
    setError(null);
    const eNorm = email.trim().toLowerCase();
    if (!eNorm) {
      setError("Enter the Email for Your Account.");
      return;
    }
    if (!isValidEmail(eNorm)) {
      setError("Enter a Valid Email Address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post("/auth/forgot-password", { email: eNorm });
      setSuccessMessage(
        res?.message ?? "A Password Reset Link Has Been Sent to Your Registered Email Address.",
      );
      setSubmitted(true);
      toast.success("Password Reset Link Sent Successfully.");
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Request Failed. Try Again Later.";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppAuthMarketingLayout variant={target}>
      <AuthFormShell title="Forgot Password">
        {submitted ? (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p className="text-foreground">{successMessage}</p>
            <p>The link expires after a limited time. Check your spam folder if you do not see it.</p>
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Button asChild variant="outline" className="h-10 flex-1">
                <Link to={loginRoute}>Back to Sign In</Link>
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-10 flex-1"
                onClick={() => {
                  setSubmitted(false);
                  setSuccessMessage(null);
                  setError(null);
                }}
              >
                Use a Different Email
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-5">
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>Could Not Send Reset Link</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <div className="app-form-field">
              <Label htmlFor="forgot-email" className={AUTH_LABEL_CLASS}>
                Email
              </Label>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="Enter Your Email Address"
                value={email}
                onChange={(ev) => setEmail(ev.target.value)}
                disabled={isSubmitting}
                className={AUTH_INPUT_CLASS}
                required
              />
            </div>
            <Button type="submit" className={AUTH_BUTTON_CLASS} disabled={isSubmitting}>
              {isSubmitting ? "Sending…" : "Send Reset Link"}
            </Button>
            <p className="text-center text-sm">
              <Link to={loginRoute} className="font-medium text-primary underline-offset-2 hover:underline">
                Back to Sign In
              </Link>
            </p>
          </form>
        )}
      </AuthFormShell>
    </AppAuthMarketingLayout>
  );
}
