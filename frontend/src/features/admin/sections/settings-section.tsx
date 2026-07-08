import type { Dispatch, ReactNode, SetStateAction } from "react";
import { CalendarRange, KeyRound, QrCode, ShieldCheck, Timer } from "lucide-react";
import {
  AdminPanel,
  adminSelectClass,
  adminSwitchRowClass,
} from "@/components/layout/admin-ui";
import {
  MasterField,
  MasterFormActions,
  MasterFormGrid,
} from "@/features/admin/components/master-setup-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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

function ToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className={adminSwitchRowClass}>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {description ? <span className="text-xs text-muted-foreground">{description}</span> : null}
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  );
}

function PanelTitle({ icon: Icon, children }: { icon: typeof ShieldCheck; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <Icon className="size-4 text-primary" aria-hidden />
      {children}
    </span>
  );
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
    <div className="grid gap-4 xl:grid-cols-2">
      <AdminPanel
        title={<PanelTitle icon={ShieldCheck}>Auth policy</PanelTitle>}
        description="Control how users authenticate into the platform."
        contentClassName="space-y-4 p-5"
      >
        <div className="space-y-2.5">
          <ToggleRow
            label="Password login"
            description="Allow sign-in with username and password."
            checked={authPolicy.password_enabled}
            onCheckedChange={(checked) =>
              setAuthPolicy((current) => ({ ...current, password_enabled: checked }))
            }
          />
          <ToggleRow
            label="MFA enabled"
            description="Offer multi-factor authentication."
            checked={authPolicy.mfa_enabled}
            onCheckedChange={(checked) =>
              setAuthPolicy((current) => ({ ...current, mfa_enabled: checked }))
            }
          />
          <ToggleRow
            label="Captcha enabled"
            description="Show a captcha challenge on login."
            checked={authPolicy.captcha_enabled}
            onCheckedChange={(checked) =>
              setAuthPolicy((current) => ({ ...current, captcha_enabled: checked }))
            }
          />
          <ToggleRow
            label="MFA enforced"
            description="Require MFA for every user."
            checked={authPolicy.mfa_enforced}
            onCheckedChange={(checked) =>
              setAuthPolicy((current) => ({ ...current, mfa_enforced: checked }))
            }
          />
        </div>
        <MasterFormActions>
          <Button type="button" onClick={onSaveAuthPolicy} disabled={working === "save-auth-policy"}>
            {working === "save-auth-policy" ? "Saving..." : "Save auth policy"}
          </Button>
        </MasterFormActions>
      </AdminPanel>

      <AdminPanel
        title={<PanelTitle icon={KeyRound}>Password policy</PanelTitle>}
        description="Set complexity and rotation requirements."
        contentClassName="space-y-4 p-5"
      >
        <MasterFormGrid>
          <MasterField label="Minimum length">
            <Input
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
          </MasterField>
          <MasterField label="Max age (days)">
            <Input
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
          </MasterField>
        </MasterFormGrid>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <ToggleRow
            label="Require uppercase"
            checked={passwordPolicy.require_uppercase}
            onCheckedChange={(checked) =>
              setPasswordPolicy((current) => ({ ...current, require_uppercase: checked }))
            }
          />
          <ToggleRow
            label="Require lowercase"
            checked={passwordPolicy.require_lowercase}
            onCheckedChange={(checked) =>
              setPasswordPolicy((current) => ({ ...current, require_lowercase: checked }))
            }
          />
          <ToggleRow
            label="Require digit"
            checked={passwordPolicy.require_digit}
            onCheckedChange={(checked) =>
              setPasswordPolicy((current) => ({ ...current, require_digit: checked }))
            }
          />
          <ToggleRow
            label="Require special"
            checked={passwordPolicy.require_special}
            onCheckedChange={(checked) =>
              setPasswordPolicy((current) => ({ ...current, require_special: checked }))
            }
          />
        </div>
        <MasterFormActions>
          <Button
            type="button"
            onClick={onSavePasswordPolicy}
            disabled={working === "save-password-policy"}
          >
            {working === "save-password-policy" ? "Saving..." : "Save password policy"}
          </Button>
        </MasterFormActions>
      </AdminPanel>

      <AdminPanel
        title={<PanelTitle icon={Timer}>Session timeout</PanelTitle>}
        description="Automatically sign out idle sessions."
        contentClassName="space-y-4 p-5"
      >
        <MasterFormGrid>
          <MasterField label="Idle timeout (minutes)">
            <Input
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
          </MasterField>
        </MasterFormGrid>
        <MasterFormActions>
          <Button type="button" onClick={onSaveSessionIdle} disabled={working === "save-session-idle"}>
            {working === "save-session-idle" ? "Saving..." : "Save timeout"}
          </Button>
        </MasterFormActions>
      </AdminPanel>

      <AdminPanel
        title={<PanelTitle icon={CalendarRange}>Financial year</PanelTitle>}
        description="Define the fiscal year start."
        contentClassName="space-y-4 p-5"
      >
        <MasterFormGrid>
          <MasterField label="Start month">
            <Input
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
          </MasterField>
          <MasterField label="Start day">
            <Input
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
          </MasterField>
          <MasterField label="Computed period" className="md:col-span-2">
            <Input
              value={`${financialYear.period_label} · ${financialYear.period_start} to ${financialYear.period_end}`}
              readOnly
              className="bg-muted/40 text-muted-foreground"
            />
          </MasterField>
        </MasterFormGrid>
        <MasterFormActions>
          <Button
            type="button"
            onClick={onSaveFinancialYear}
            disabled={working === "save-financial-year"}
          >
            {working === "save-financial-year" ? "Saving..." : "Save financial year"}
          </Button>
        </MasterFormActions>
      </AdminPanel>

      <AdminPanel
        className="xl:col-span-2"
        title={<PanelTitle icon={QrCode}>Warehouse barcode and QR settings</PanelTitle>}
        description="Configure label technology, symbology, and print layout."
        contentClassName="space-y-4 p-5"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <MasterField label="Default label technology">
            <select
              className={adminSelectClass}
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
          </MasterField>

          <MasterField label="Print format">
            <select
              className={adminSelectClass}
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
          </MasterField>

          <MasterField label="Barcode symbology">
            <select
              className={adminSelectClass}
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
          </MasterField>

          <MasterField label="QR error correction">
            <select
              className={adminSelectClass}
              value={warehouseCodeSettings.qr_error_correction}
              onChange={(event) =>
                setWarehouseCodeSettings((current) => ({
                  ...current,
                  qr_error_correction: event.target
                    .value as WarehouseCodeSettingsPublic["qr_error_correction"],
                }))
              }
            >
              <option value="L">L</option>
              <option value="M">M</option>
              <option value="Q">Q</option>
              <option value="H">H</option>
            </select>
          </MasterField>

          <MasterField label="Barcode bar width">
            <Input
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
          </MasterField>

          <MasterField label="Barcode bar height">
            <Input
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
          </MasterField>

          <MasterField label="QR box size">
            <Input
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
          </MasterField>

          <MasterField label="QR border">
            <Input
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
          </MasterField>

          <MasterField label="Label width (mm)">
            <Input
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
          </MasterField>

          <MasterField label="Label height (mm)">
            <Input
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
          </MasterField>

          <MasterField label="Scanner reprint rule">
            <select
              className={adminSelectClass}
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
          </MasterField>

          <MasterField label="RFID reprint rule">
            <select
              className={adminSelectClass}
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
          </MasterField>
        </div>

        <ToggleRow
          label="Show human readable barcode text"
          description="Print the encoded value beneath the barcode."
          checked={warehouseCodeSettings.barcode_include_human_readable}
          onCheckedChange={(checked) =>
            setWarehouseCodeSettings((current) => ({
              ...current,
              barcode_include_human_readable: checked,
            }))
          }
        />

        <MasterFormActions>
          <Button
            type="button"
            onClick={onSaveWarehouseCodeSettings}
            disabled={working === "save-warehouse-code-settings"}
          >
            {working === "save-warehouse-code-settings"
              ? "Saving..."
              : "Save barcode and QR settings"}
          </Button>
        </MasterFormActions>
      </AdminPanel>
    </div>
  );
}
