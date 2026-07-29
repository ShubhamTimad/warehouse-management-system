import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { AppAuthMarketingLayout } from "@/components/layout/app-auth-marketing-layout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const target = searchParams.get("target") || "workspace";

  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      await api.post("/auth/forgot-password", { email: email.trim() });
      setSent(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Failed to send password reset email. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const loginRoute = target === "admin" ? "/admin/login" : "/workspace/login";

  return (
    <AppAuthMarketingLayout variant={target}>
      <AuthFormShell
        title="Forgot Password?"
        description="Enter your registered email address and we'll send you a link to reset your password."
      >
        {sent ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="size-7" />
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-semibold text-foreground">
                Check Your Inbox
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                If an account exists for <strong className="text-foreground">{email}</strong>, you will receive a password reset link shortly.
              </p>
            </div>

            <div className="pt-2">
              <Link to={loginRoute}>
                <Button variant="outline" className="w-full gap-2">
                  <ArrowLeft className="size-4" /> Back to Sign In
                </Button>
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
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@company.com"
                  autoComplete="email"
                  className="h-11 pl-10"
                  required
                />
                <Mail className="absolute left-3 top-3.5 size-4 text-muted-foreground" />
              </div>
            </div>

            <Button type="submit" className="h-11 w-full" disabled={submitting}>
              {submitting ? "Sending Link..." : "Send Reset Link"}
            </Button>

            <div className="pt-2 text-center">
              <Link
                to={loginRoute}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" /> Return to Sign In
              </Link>
            </div>
          </form>
        )}
      </AuthFormShell>
    </AppAuthMarketingLayout>
  );
}
