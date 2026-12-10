import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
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
        title="Forgot Password"
        description=""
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
                <Button variant="outline" className="h-12 w-full gap-2 rounded-[10px]">
                  <ArrowLeft className="size-4" /> Back to Sign In
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-semibold text-slate-900">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email address"
                autoComplete="email"
                className="h-12 rounded-[10px] border-slate-300/90 bg-white px-4 text-sm text-slate-900 shadow-none placeholder:text-slate-400 focus-visible:border-[#1d6bf3] focus-visible:ring-2 focus-visible:ring-[#1d6bf3]/20"
                required
              />
            </div>

            <div className="pt-1">
              <Button
                type="submit"
                className="h-12 w-full rounded-[10px] bg-[#1d6bf3] hover:bg-[#1557d0] text-white font-semibold shadow-sm text-sm cursor-pointer"
                disabled={submitting}
              >
                {submitting ? "Sending Link..." : "Send Reset Link"}
              </Button>
            </div>

            <div className="pt-1 text-center">
              <Link
                to={loginRoute}
                className="text-sm font-semibold text-[#1d6bf3] hover:text-[#1557d0] hover:underline"
              >
                Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </AuthFormShell>
    </AppAuthMarketingLayout>
  );
}
