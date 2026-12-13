import { useRef, useState } from "react";
import { toast } from "sonner";
import { Upload, RotateCcw } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import {
  notifyBrandLogoUpdated,
  useBrandLogoSrc,
} from "@/components/layout/app-brand-mark";
import {
  AdminPanel,
  AdminPillBadge,
  AdminPrimaryButton,
  adminSwitchRowClass,
  adminTabsListClass,
  adminTabsTriggerClass,
} from "@/components/layout/admin-ui";
import {
  MasterField,
  MasterFormGrid,
} from "@/features/admin/components/master-setup-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { isScanModeRfid } from "@/features/admin/utils";

function ToggleRow({ label, description, checked, onCheckedChange }) {
  return (
    <label className={adminSwitchRowClass}>
      <span className="flex flex-col gap-0.5 pr-3">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {description ? (
          <span className="text-xs text-muted-foreground">{description}</span>
        ) : null}
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  );
}

export function SettingsSection({
  working,
  authPolicy,
  passwordPolicy,
  sessionIdle,
  warehouses = [],
  plants = [],
  setAuthPolicy,
  setPasswordPolicy,
  setSessionIdle,
  onSaveAuthPolicy,
  onSavePasswordPolicy,
  onSaveSessionIdle,
  onToggleWarehouseQI,
  onToggleWarehouseScanMode,
}) {
  const [tab, setTab] = useState("security");
  const { src: brandLogoSrc, isCustom: hasCustomLogo } = useBrandLogoSrc();
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInputRef = useRef(null);

  async function handleLogoFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    setLogoBusy(true);
    try {
      const res = await api.put("/admin/settings/brand-logo", formData, { auth: true });
      notifyBrandLogoUpdated(res?.version || String(Date.now()));
      toast.success("Application Logo Updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to Upload Logo");
    } finally {
      setLogoBusy(false);
    }
  }

  async function handleResetLogo() {
    setLogoBusy(true);
    try {
      await api.delete("/admin/settings/brand-logo", { auth: true });
      notifyBrandLogoUpdated(null);
      toast.success("Application Logo Reset to Default");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to Reset Logo");
    } finally {
      setLogoBusy(false);
    }
  }

  return (
    <AdminPage fullWidth>
      <Tabs value={tab} onValueChange={setTab} className="gap-5">
        <TabsList variant="line" className="app-tabs-bar w-full justify-start rounded-none border-0 border-b border-border/80 bg-transparent p-0">
          <TabsTrigger className={adminTabsTriggerClass} value="security">
            Security
          </TabsTrigger>
          <TabsTrigger className={adminTabsTriggerClass} value="appearance">
            Appearance
          </TabsTrigger>
          <TabsTrigger className={adminTabsTriggerClass} value="warehouse">
            Warehouse
          </TabsTrigger>
        </TabsList>

        <TabsContent value="appearance" className="space-y-5">
          <AdminPanel
            title="Application Logo"
            description="Upload a PNG, JPEG, WEBP, or SVG Logo (Up to 2 MB) Shown on the Login Page, Workspace Sidebar, and Admin Console."
            contentClassName="space-y-4 p-5"
            footer={
              <div className="flex flex-wrap items-center justify-end gap-2">
                {hasCustomLogo ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={logoBusy}
                    onClick={handleResetLogo}
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                    Reset to Default
                  </Button>
                ) : null}
                <AdminPrimaryButton
                  type="button"
                  disabled={logoBusy}
                  onClick={() => logoInputRef.current?.click()}
                >
                  <Upload className="size-3.5" aria-hidden />
                  {logoBusy ? "Uploading..." : "Upload Logo"}
                </AdminPrimaryButton>
              </div>
            }
          >
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={handleLogoFileChange}
            />
            <div className="flex flex-wrap items-center gap-5 rounded-lg border border-border bg-muted/20 p-5">
              <div className="flex h-16 min-w-[10rem] items-center justify-center rounded-lg border border-border bg-card px-4 shadow-sm">
                <img
                  src={brandLogoSrc}
                  alt="Application Logo Preview"
                  className="max-h-11 w-auto object-contain"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">Current Logo</span>
                  <AdminPillBadge tone={hasCustomLogo ? "primary" : "neutral"}>
                    {hasCustomLogo ? "Custom" : "Default"}
                  </AdminPillBadge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Recommended transparent PNG or SVG with horizontal aspect ratio.
                </p>
              </div>
            </div>
          </AdminPanel>
        </TabsContent>

        <TabsContent value="security" className="grid gap-5 xl:grid-cols-2">
          <AdminPanel
            title="Auth Policy"
            description="Control How User Authentication Works Across the Platform."
            contentClassName="space-y-3 p-5"
            footer={
              <div className="flex justify-end">
                <AdminPrimaryButton
                  type="button"
                  onClick={onSaveAuthPolicy}
                  disabled={working === "save-auth-policy"}
                >
                  {working === "save-auth-policy" ? "Saving..." : "Save Auth Policy"}
                </AdminPrimaryButton>
              </div>
            }
          >
            <ToggleRow
              label="Password Login"
              description="Allow Sign-in with Username and Password."
              checked={authPolicy.password_enabled}
              onCheckedChange={(checked) =>
                setAuthPolicy((current) => ({
                  ...current,
                  password_enabled: checked,
                }))
              }
            />
            <ToggleRow
              label="MFA Enabled"
              description="Offer Multi-Factor Authentication."
              checked={authPolicy.mfa_enabled}
              onCheckedChange={(checked) =>
                setAuthPolicy((current) => ({ ...current, mfa_enabled: checked }))
              }
            />
            <ToggleRow
              label="Captcha Enabled"
              description="Show a Captcha Challenge on Login."
              checked={authPolicy.captcha_enabled}
              onCheckedChange={(checked) =>
                setAuthPolicy((current) => ({
                  ...current,
                  captcha_enabled: checked,
                }))
              }
            />
            <ToggleRow
              label="MFA Enforced"
              description="Require MFA for Every User."
              checked={authPolicy.mfa_enforced}
              onCheckedChange={(checked) =>
                setAuthPolicy((current) => ({
                  ...current,
                  mfa_enforced: checked,
                }))
              }
            />
          </AdminPanel>

          <AdminPanel
            title="Password Policy"
            description="Set Password Complexity and Rotation Requirement."
            contentClassName="space-y-4 p-5"
            footer={
              <div className="flex justify-end">
                <AdminPrimaryButton
                  type="button"
                  onClick={onSavePasswordPolicy}
                  disabled={working === "save-password-policy"}
                >
                  {working === "save-password-policy"
                    ? "Saving..."
                    : "Save Password Policy"}
                </AdminPrimaryButton>
              </div>
            }
          >
            <MasterFormGrid>
              <MasterField label="Minimum Length">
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
              <MasterField label="Max Age (Day)">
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
                label="Require Uppercase"
                checked={passwordPolicy.require_uppercase}
                onCheckedChange={(checked) =>
                  setPasswordPolicy((current) => ({
                    ...current,
                    require_uppercase: checked,
                  }))
                }
              />
              <ToggleRow
                label="Require Lowercase"
                checked={passwordPolicy.require_lowercase}
                onCheckedChange={(checked) =>
                  setPasswordPolicy((current) => ({
                    ...current,
                    require_lowercase: checked,
                  }))
                }
              />
              <ToggleRow
                label="Require Digit"
                checked={passwordPolicy.require_digit}
                onCheckedChange={(checked) =>
                  setPasswordPolicy((current) => ({
                    ...current,
                    require_digit: checked,
                  }))
                }
              />
              <ToggleRow
                label="Require Special"
                checked={passwordPolicy.require_special}
                onCheckedChange={(checked) =>
                  setPasswordPolicy((current) => ({
                    ...current,
                    require_special: checked,
                  }))
                }
              />
            </div>
          </AdminPanel>

          <AdminPanel
            title="Session Timeout"
            description="Automatically Sign Out an Idle Session."
            contentClassName="space-y-4 p-5"
            footer={
              <div className="flex justify-end">
                <AdminPrimaryButton
                  type="button"
                  onClick={onSaveSessionIdle}
                  disabled={working === "save-session-idle"}
                >
                  {working === "save-session-idle" ? "Saving..." : "Save Timeout"}
                </AdminPrimaryButton>
              </div>
            }
          >
            <MasterFormGrid>
              <MasterField label="Idle Timeout (Minute)">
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
          </AdminPanel>
        </TabsContent>

        <TabsContent value="warehouse" className="space-y-5">
          <AdminPanel
            title="Warehouse Quality Inspection Configuration"
            description="Enable or Disable Quality Inspection Workflow per Warehouse."
            contentClassName="p-5"
          >
            <div className="divide-y divide-border/60 rounded-lg border border-border bg-card">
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
                            <AdminPillBadge tone="neutral">
                              Plant: {plant.code} ({plant.name})
                            </AdminPillBadge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {isEnabled
                            ? "Quality Inspection is active before label print and putaway."
                            : "Quality Inspection is off; inbound receipt moves directly to label print."}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <AdminPillBadge tone={isEnabled ? "success" : "neutral"}>
                          {isEnabled ? "QI ON" : "QI OFF"}
                        </AdminPillBadge>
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
                  No warehouse found. Configure warehouse in Master Setup first.
                </div>
              )}
            </div>
          </AdminPanel>

          <AdminPanel
            title="Warehouse RFID Scanning Configuration"
            description="Turn RFID on or off separately for material scans and bin scans. When RFID is off, that scan uses QR / Barcode."
            contentClassName="p-5"
          >
            <div className="divide-y divide-border/60 rounded-lg border border-border bg-card">
              {warehouses && warehouses.length > 0 ? (
                warehouses.map((wh) => {
                  const plant = (plants || []).find(
                    (p) => String(p.id) === String(wh.plant_id),
                  );
                  const materialRfidOn = isScanModeRfid(
                    wh.material_scan_mode,
                    wh.is_rfid_enabled,
                  );
                  const binRfidOn = isScanModeRfid(
                    wh.bin_scan_mode,
                    wh.is_rfid_enabled,
                  );
                  return (
                    <div
                      key={wh.id}
                      className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between"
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
                            <AdminPillBadge tone="neutral">
                              Plant: {plant.code} ({plant.name})
                            </AdminPillBadge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          RFID off uses QR / Barcode camera scanning for that field.
                        </p>
                      </div>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                        <div className="flex items-center justify-between gap-3 sm:justify-start">
                          <span className="text-sm font-medium text-foreground">
                            Material RFID
                          </span>
                          <AdminPillBadge tone={materialRfidOn ? "info" : "neutral"}>
                            {materialRfidOn ? "ON" : "OFF"}
                          </AdminPillBadge>
                          <Switch
                            checked={materialRfidOn}
                            disabled={working === `toggle-rfid-material-${wh.id}`}
                            onCheckedChange={(checked) =>
                              onToggleWarehouseScanMode?.(wh.id, "material", checked)
                            }
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 sm:justify-start">
                          <span className="text-sm font-medium text-foreground">
                            Bin RFID
                          </span>
                          <AdminPillBadge tone={binRfidOn ? "info" : "neutral"}>
                            {binRfidOn ? "ON" : "OFF"}
                          </AdminPillBadge>
                          <Switch
                            checked={binRfidOn}
                            disabled={working === `toggle-rfid-bin-${wh.id}`}
                            onCheckedChange={(checked) =>
                              onToggleWarehouseScanMode?.(wh.id, "bin", checked)
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-6 text-center text-sm text-muted-foreground">
                  No warehouse found. Configure warehouse in Master Setup first.
                </div>
              )}
            </div>
          </AdminPanel>
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}
