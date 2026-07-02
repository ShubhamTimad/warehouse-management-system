import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/auth-context";
import { getLoginRoute, parseLoginTarget, resolveAppRouteForUser } from "../lib/login-target";

export function MfaPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const mode = params.get("mode");
  const target = parseLoginTarget(params.get("target"));
  const challengeToken = params.get("challenge") ?? "";
  const setupToken = params.get("setup") ?? "";

  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
        setError(caught instanceof Error ? caught.message : "Unable to start MFA setup.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [auth, mode, setupToken]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
        state: { message: "MFA setup completed. Sign in again to continue." },
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to verify OTP.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="screen-center">
      <section className="auth-panel narrow-panel">
        <div className="brand-lockup">
          <span className="brand-chip">MFA</span>
          <div>
            <h2>{mode === "setup" ? "Complete MFA Setup" : "Verify OTP"}</h2>
            <p>
              {mode === "setup"
                ? `Finish TOTP enrollment before returning to the ${target === "admin" ? "admin portal" : "warehouse workspace"}.`
                : `Enter the one-time password for the ${target === "admin" ? "admin portal" : "warehouse workspace"}.`}
            </p>
          </div>
        </div>

        {loading ? <div className="inline-note">Preparing MFA Challenge...</div> : null}
        {message ? <div className="inline-note">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            <span>One-Time Password</span>
            <input
              value={otp}
              onChange={(event) => setOtp(event.target.value)}
              placeholder="123456"
              inputMode="numeric"
              minLength={6}
              maxLength={12}
              required
            />
          </label>

          <button type="submit" className="primary-button" disabled={submitting || loading}>
            {submitting ? "Verifying..." : "Continue"}
          </button>
        </form>
      </section>
    </main>
  );
}
