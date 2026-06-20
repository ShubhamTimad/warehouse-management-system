import type { Dispatch, SetStateAction } from "react";
import type {
  AuthPolicyPublic,
  FinancialYearSettingsPublic,
  PasswordPolicyPublic,
  SessionIdleSettingsPublic,
} from "../../../types/api";

interface SettingsSectionProps {
  working: string | null;
  authPolicy: AuthPolicyPublic;
  passwordPolicy: PasswordPolicyPublic;
  sessionIdle: SessionIdleSettingsPublic;
  financialYear: FinancialYearSettingsPublic;
  setAuthPolicy: Dispatch<SetStateAction<AuthPolicyPublic>>;
  setPasswordPolicy: Dispatch<SetStateAction<PasswordPolicyPublic>>;
  setSessionIdle: Dispatch<SetStateAction<SessionIdleSettingsPublic>>;
  setFinancialYear: Dispatch<SetStateAction<FinancialYearSettingsPublic>>;
  onSaveAuthPolicy: () => void;
  onSavePasswordPolicy: () => void;
  onSaveSessionIdle: () => void;
  onSaveFinancialYear: () => void;
}

export function SettingsSection({
  working,
  authPolicy,
  passwordPolicy,
  sessionIdle,
  financialYear,
  setAuthPolicy,
  setPasswordPolicy,
  setSessionIdle,
  setFinancialYear,
  onSaveAuthPolicy,
  onSavePasswordPolicy,
  onSaveSessionIdle,
  onSaveFinancialYear,
}: SettingsSectionProps) {
  return (
    <section className="content-grid two-column">
      <article className="panel-card form-card">
        <div className="panel-head">
          <h2>Auth policy</h2>
        </div>
        <div className="toggle-list">
          <label className="toggle-field">
            <span>Password login</span>
            <input
              type="checkbox"
              checked={authPolicy.password_enabled}
              onChange={(event) =>
                setAuthPolicy((current) => ({ ...current, password_enabled: event.target.checked }))
              }
            />
          </label>
          <label className="toggle-field">
            <span>MFA enabled</span>
            <input
              type="checkbox"
              checked={authPolicy.mfa_enabled}
              onChange={(event) =>
                setAuthPolicy((current) => ({ ...current, mfa_enabled: event.target.checked }))
              }
            />
          </label>
          <label className="toggle-field">
            <span>Captcha enabled</span>
            <input
              type="checkbox"
              checked={authPolicy.captcha_enabled}
              onChange={(event) =>
                setAuthPolicy((current) => ({ ...current, captcha_enabled: event.target.checked }))
              }
            />
          </label>
          <label className="toggle-field">
            <span>MFA enforced</span>
            <input
              type="checkbox"
              checked={authPolicy.mfa_enforced}
              onChange={(event) =>
                setAuthPolicy((current) => ({ ...current, mfa_enforced: event.target.checked }))
              }
            />
          </label>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={onSaveAuthPolicy}
            disabled={working === "save-auth-policy"}
          >
            {working === "save-auth-policy" ? "Saving..." : "Save auth policy"}
          </button>
        </div>
      </article>

      <article className="panel-card form-card">
        <div className="panel-head">
          <h2>Password policy</h2>
        </div>
        <div className="form-grid">
          <label>
            <span>Minimum length</span>
            <input
              type="number"
              min={1}
              max={256}
              value={passwordPolicy.min_length}
              onChange={(event) =>
                setPasswordPolicy((current) => ({
                  ...current,
                  min_length: Number(event.target.value),
                }))
              }
            />
          </label>
          <label>
            <span>Max age days</span>
            <input
              type="number"
              min={0}
              max={36500}
              value={passwordPolicy.max_age_days}
              onChange={(event) =>
                setPasswordPolicy((current) => ({
                  ...current,
                  max_age_days: Number(event.target.value),
                }))
              }
            />
          </label>
          <label className="toggle-field">
            <span>Require uppercase</span>
            <input
              type="checkbox"
              checked={passwordPolicy.require_uppercase}
              onChange={(event) =>
                setPasswordPolicy((current) => ({
                  ...current,
                  require_uppercase: event.target.checked,
                }))
              }
            />
          </label>
          <label className="toggle-field">
            <span>Require lowercase</span>
            <input
              type="checkbox"
              checked={passwordPolicy.require_lowercase}
              onChange={(event) =>
                setPasswordPolicy((current) => ({
                  ...current,
                  require_lowercase: event.target.checked,
                }))
              }
            />
          </label>
          <label className="toggle-field">
            <span>Require digit</span>
            <input
              type="checkbox"
              checked={passwordPolicy.require_digit}
              onChange={(event) =>
                setPasswordPolicy((current) => ({
                  ...current,
                  require_digit: event.target.checked,
                }))
              }
            />
          </label>
          <label className="toggle-field">
            <span>Require special</span>
            <input
              type="checkbox"
              checked={passwordPolicy.require_special}
              onChange={(event) =>
                setPasswordPolicy((current) => ({
                  ...current,
                  require_special: event.target.checked,
                }))
              }
            />
          </label>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={onSavePasswordPolicy}
            disabled={working === "save-password-policy"}
          >
            {working === "save-password-policy" ? "Saving..." : "Save password policy"}
          </button>
        </div>
      </article>

      <article className="panel-card form-card">
        <div className="panel-head">
          <h2>Session timeout</h2>
        </div>
        <div className="form-grid">
          <label>
            <span>Idle timeout in minutes</span>
            <input
              type="number"
              min={1}
              max={1440}
              value={sessionIdle.idle_timeout_minutes}
              onChange={(event) =>
                setSessionIdle({
                  idle_timeout_minutes: Number(event.target.value),
                })
              }
            />
          </label>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={onSaveSessionIdle}
            disabled={working === "save-session-idle"}
          >
            {working === "save-session-idle" ? "Saving..." : "Save timeout"}
          </button>
        </div>
      </article>

      <article className="panel-card form-card">
        <div className="panel-head">
          <h2>Financial year</h2>
        </div>
        <div className="form-grid">
          <label>
            <span>Start month</span>
            <input
              type="number"
              min={1}
              max={12}
              value={financialYear.start_month}
              onChange={(event) =>
                setFinancialYear((current) => ({
                  ...current,
                  start_month: Number(event.target.value),
                }))
              }
            />
          </label>
          <label>
            <span>Start day</span>
            <input
              type="number"
              min={1}
              max={31}
              value={financialYear.start_day}
              onChange={(event) =>
                setFinancialYear((current) => ({
                  ...current,
                  start_day: Number(event.target.value),
                }))
              }
            />
          </label>
          <label className="readonly-field">
            <span>Computed period</span>
            <input
              value={`${financialYear.period_label} · ${financialYear.period_start} to ${financialYear.period_end}`}
              readOnly
            />
          </label>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={onSaveFinancialYear}
            disabled={working === "save-financial-year"}
          >
            {working === "save-financial-year" ? "Saving..." : "Save financial year"}
          </button>
        </div>
      </article>
    </section>
  );
}
