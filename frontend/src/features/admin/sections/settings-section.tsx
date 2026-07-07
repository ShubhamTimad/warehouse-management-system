import type { Dispatch, SetStateAction } from "react";
import type {
  AuthPolicyPublic,
  FinancialYearSettingsPublic,
  PasswordPolicyPublic,
  SessionIdleSettingsPublic,
  WarehouseCodeSettingsPublic,
} from "../../../types/api";

interface SettingsSectionProps {
  working: string | null;
  authPolicy: AuthPolicyPublic;
  passwordPolicy: PasswordPolicyPublic;
  sessionIdle: SessionIdleSettingsPublic;
  financialYear: FinancialYearSettingsPublic;
  warehouseCodeSettings: WarehouseCodeSettingsPublic;
  setAuthPolicy: Dispatch<SetStateAction<AuthPolicyPublic>>;
  setPasswordPolicy: Dispatch<SetStateAction<PasswordPolicyPublic>>;
  setSessionIdle: Dispatch<SetStateAction<SessionIdleSettingsPublic>>;
  setFinancialYear: Dispatch<SetStateAction<FinancialYearSettingsPublic>>;
  setWarehouseCodeSettings: Dispatch<SetStateAction<WarehouseCodeSettingsPublic>>;
  onSaveAuthPolicy: () => void;
  onSavePasswordPolicy: () => void;
  onSaveSessionIdle: () => void;
  onSaveFinancialYear: () => void;
  onSaveWarehouseCodeSettings: () => void;
}

export function SettingsSection({
  working,
  authPolicy,
  passwordPolicy,
  sessionIdle,
  financialYear,
  warehouseCodeSettings,
  setAuthPolicy,
  setPasswordPolicy,
  setSessionIdle,
  setFinancialYear,
  setWarehouseCodeSettings,
  onSaveAuthPolicy,
  onSavePasswordPolicy,
  onSaveSessionIdle,
  onSaveFinancialYear,
  onSaveWarehouseCodeSettings,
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

      <article className="panel-card form-card full-span">
        <div className="panel-head">
          <h2>Warehouse barcode and QR settings</h2>
        </div>
        <div className="form-grid">
          <label>
            <span>Default label technology</span>
            <select
              value={warehouseCodeSettings.default_label_technology}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  default_label_technology: event.target.value,
                }))
              }
            >
              <option value="SCANNER_CODE">Scanner code</option>
              <option value="RFID">RFID</option>
            </select>
          </label>

          <label>
            <span>Print format</span>
            <select
              value={warehouseCodeSettings.print_format}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  print_format: event.target.value as WarehouseCodeSettingsPublic["print_format"],
                }))
              }
            >
              <option value="BOTH">Barcode + QR</option>
              <option value="BARCODE_ONLY">Barcode only</option>
              <option value="QR_ONLY">QR only</option>
            </select>
          </label>

          <label>
            <span>Barcode symbology</span>
            <select
              value={warehouseCodeSettings.barcode_symbology}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  barcode_symbology: event.target.value,
                }))
              }
            >
              <option value="CODE128">CODE128</option>
            </select>
          </label>

          <label>
            <span>QR error correction</span>
            <select
              value={warehouseCodeSettings.qr_error_correction}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  qr_error_correction: event.target.value as WarehouseCodeSettingsPublic["qr_error_correction"],
                }))
              }
            >
              <option value="L">L</option>
              <option value="M">M</option>
              <option value="Q">Q</option>
              <option value="H">H</option>
            </select>
          </label>

          <label>
            <span>Barcode bar width</span>
            <input
              type="number"
              min={0.2}
              max={10}
              step={0.1}
              value={warehouseCodeSettings.barcode_bar_width}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  barcode_bar_width: Number(event.target.value),
                }))
              }
            />
          </label>

          <label>
            <span>Barcode bar height</span>
            <input
              type="number"
              min={10}
              max={200}
              step={1}
              value={warehouseCodeSettings.barcode_bar_height}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  barcode_bar_height: Number(event.target.value),
                }))
              }
            />
          </label>

          <label>
            <span>QR box size</span>
            <input
              type="number"
              min={1}
              max={30}
              step={1}
              value={warehouseCodeSettings.qr_box_size}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  qr_box_size: Number(event.target.value),
                }))
              }
            />
          </label>

          <label>
            <span>QR border</span>
            <input
              type="number"
              min={0}
              max={10}
              step={1}
              value={warehouseCodeSettings.qr_border}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  qr_border: Number(event.target.value),
                }))
              }
            />
          </label>

          <label>
            <span>Label width in mm</span>
            <input
              type="number"
              min={10}
              max={500}
              step={1}
              value={warehouseCodeSettings.label_width_mm}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  label_width_mm: Number(event.target.value),
                }))
              }
            />
          </label>

          <label>
            <span>Label height in mm</span>
            <input
              type="number"
              min={10}
              max={500}
              step={1}
              value={warehouseCodeSettings.label_height_mm}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  label_height_mm: Number(event.target.value),
                }))
              }
            />
          </label>

          <label>
            <span>Scanner reprint rule</span>
            <select
              value={warehouseCodeSettings.scanner_reprint_policy}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  scanner_reprint_policy: event.target.value,
                }))
              }
            >
              <option value="KEEP_SAME_CODE">Keep same code</option>
              <option value="REPLACE_WITH_NEW_CODE">Replace with new code</option>
            </select>
          </label>

          <label>
            <span>RFID reprint rule</span>
            <select
              value={warehouseCodeSettings.rfid_reprint_policy}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  rfid_reprint_policy: event.target.value,
                }))
              }
            >
              <option value="KEEP_SAME_CODE">Keep same code</option>
              <option value="REPLACE_WITH_NEW_CODE">Replace with new code</option>
            </select>
          </label>

          <label className="toggle-field full-span">
            <span>Show human readable barcode text</span>
            <input
              type="checkbox"
              checked={warehouseCodeSettings.barcode_include_human_readable}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  barcode_include_human_readable: event.target.checked,
                }))
              }
            />
          </label>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={onSaveWarehouseCodeSettings}
            disabled={working === "save-warehouse-code-settings"}
          >
            {working === "save-warehouse-code-settings" ? "Saving..." : "Save barcode and QR settings"}
          </button>
        </div>
      </article>
    </section>
  );
}
