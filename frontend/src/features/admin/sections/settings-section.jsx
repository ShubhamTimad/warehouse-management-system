import {
  ClipboardCheck,
  KeyRound,
  QrCode,
  Radio,
  ShieldCheck,
  Timer,
} from "lucide-react";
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

function ToggleRow({ label, description, checked, onCheckedChange }) {
  return (
    <label className={adminSwitchRowClass}>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{label}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  );
}

function PanelTitle({ icon: Icon, children }) {
  return (
    <span className="flex items-center gap-2">
      <Icon className="size-4 text-primary" aria-hidden />
      <span>{children}</span>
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
  warehouses = [],
  plants = [],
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
  onToggleWarehouseQI,
  onToggleWarehouseRfid,
}) {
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
              setAuthPolicy((current) => ({
                ...current,
                password_enabled: checked,
              }))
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
              setAuthPolicy((current) => ({
                ...current,
                captcha_enabled: checked,
              }))
            }
          />

          <ToggleRow
            label="MFA enforced"
            description="Require MFA for every user."
            checked={authPolicy.mfa_enforced}
            onCheckedChange={(checked) =>
              setAuthPolicy((current) => ({
                ...current,
                mfa_enforced: checked,
              }))
            }
          />
        </div>
        <MasterFormActions>
          <Button
            type="button"
            onClick={onSaveAuthPolicy}
            disabled={working === "save-auth-policy"}
          >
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
              setPasswordPolicy((current) => ({
                ...current,
                require_uppercase: checked,
              }))
            }
          />

          <ToggleRow
            label="Require lowercase"
            checked={passwordPolicy.require_lowercase}
            onCheckedChange={(checked) =>
              setPasswordPolicy((current) => ({
                ...current,
                require_lowercase: checked,
              }))
            }
          />

          <ToggleRow
            label="Require digit"
            checked={passwordPolicy.require_digit}
            onCheckedChange={(checked) =>
              setPasswordPolicy((current) => ({
                ...current,
                require_digit: checked,
              }))
            }
          />

          <ToggleRow
            label="Require special"
            checked={passwordPolicy.require_special}
            onCheckedChange={(checked) =>
              setPasswordPolicy((current) => ({
                ...current,
                require_special: checked,
              }))
            }
          />
        </div>
        <MasterFormActions>
          <Button
            type="button"
            onClick={onSavePasswordPolicy}
            disabled={working === "save-password-policy"}
          >
            {working === "save-password-policy"
              ? "Saving..."
              : "Save password policy"}
          </Button>
        </MasterFormActions>
      </AdminPanel>

      <AdminPanel
        className="xl:col-span-2"
        title={
          <PanelTitle icon={QrCode}>
            Warehouse barcode and QR settings
          </PanelTitle>
        }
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
                  print_format: event.target.value,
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
                  qr_error_correction: event.target.value,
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
              <option value="REPLACE_WITH_NEW_CODE">
                Replace with new code
              </option>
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
              <option value="REPLACE_WITH_NEW_CODE">
                Replace with new code
              </option>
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
          <Button
            type="button"
            onClick={onSaveSessionIdle}
            disabled={working === "save-session-idle"}
          >
            {working === "save-session-idle" ? "Saving..." : "Save timeout"}
          </Button>
        </MasterFormActions>
      </AdminPanel>

      <AdminPanel
        className="xl:col-span-2"
        title={
          <PanelTitle icon={ClipboardCheck}>
            Warehouse Quality Inspection (QI) Configuration
          </PanelTitle>
        }
        description="Enable or disable Quality Inspection workflow per warehouse. When OFF, inbound Goods Receipts skip Quality Inspection and proceed directly to label print and putaway."
        contentClassName="space-y-4 p-5"
      >
        <div className="divide-y divide-border/60 rounded-lg border bg-card">
          {warehouses && warehouses.length > 0 ? (
            warehouses.map((wh) => {
              const plant = (plants || []).find(
                (p) => String(p.id) === String(wh.plant_id),
              );
              const isEnabled = Boolean(wh.is_quality_inspection_enabled);
              return (
                <div
                  key={wh.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {wh.warehouse_code}
                      </span>
                      <span className="text-muted-foreground">—</span>
                      <span className="text-sm font-medium text-foreground">
                        {wh.warehouse_name}
                      </span>
                      {plant ? (
                        <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          Plant: {plant.code} ({plant.name})
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {isEnabled
                        ? "Quality Inspection is ACTIVE. Inbound Goods Receipt items must be inspected and accepted before label print / putaway."
                        : "Quality Inspection is OFF. Inbound Goods Receipt items skip inspection and move directly to label print."}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        isEnabled
                          ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                          : "bg-muted text-muted-foreground border border-border"
                      }`}
                    >
                      {isEnabled ? "QI ON" : "QI OFF"}
                    </span>
                    <Switch
                      checked={isEnabled}
                      disabled={working === `toggle-qi-${wh.id}`}
                      onCheckedChange={(checked) =>
                        onToggleWarehouseQI?.(wh.id, checked)
                      }
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No warehouses found. Configure warehouses in Master Data first.
            </div>
          )}
        </div>
      </AdminPanel>

      <AdminPanel
        className="xl:col-span-2"
        title={
          <PanelTitle icon={Radio}>
            Warehouse RFID Scanning Configuration
          </PanelTitle>
        }
        description="Enable or disable RFID scanning mode per warehouse. When ON, mobile devices active in this warehouse will activate RFID reader integration for inventory and order operations."
        contentClassName="space-y-4 p-5"
      >
        <div className="divide-y divide-border/60 rounded-lg border bg-card">
          {warehouses && warehouses.length > 0 ? (
            warehouses.map((wh) => {
              const plant = (plants || []).find(
                (p) => String(p.id) === String(wh.plant_id),
              );
              const isRfidEnabled = Boolean(wh.is_rfid_enabled);
              return (
                <div
                  key={wh.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {wh.warehouse_code}
                      </span>
                      <span className="text-muted-foreground">—</span>
                      <span className="text-sm font-medium text-foreground">
                        {wh.warehouse_name}
                      </span>
                      {plant ? (
                        <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          Plant: {plant.code} ({plant.name})
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {isRfidEnabled
                        ? "RFID Scanning is ACTIVE. Mobile devices in this warehouse will use RFID tag scanner mode."
                        : "RFID Scanning is OFF. Mobile devices in this warehouse will use standard Barcode / QR camera scanner mode."}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        isRfidEnabled
                          ? "bg-blue-500/10 text-blue-600 border border-blue-500/20 dark:text-blue-400"
                          : "bg-muted text-muted-foreground border border-border"
                      }`}
                    >
                      {isRfidEnabled ? "RFID ON" : "RFID OFF"}
                    </span>
                    <Switch
                      checked={isRfidEnabled}
                      disabled={working === `toggle-rfid-${wh.id}`}
                      onCheckedChange={(checked) =>
                        onToggleWarehouseRfid?.(wh.id, checked)
                      }
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No warehouses found. Configure warehouses in Master Data first.
            </div>
          )}
        </div>
      </AdminPanel>
    </div>
  );
}
