import { useState, useEffect } from "react";
import {
  Mail,
  Send,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Server,
  Key,
  ShieldCheck,
  RefreshCw,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  loadEmailDelivery,
  saveEmailDelivery,
  testEmailDelivery,
} from "../api/admin-portal-api";

export function EmailSettingsSection({ userEmail = "" }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState(userEmail || "");
  const [testResult, setTestResult] = useState(null); // { success: boolean, message: string }

  const [form, setForm] = useState({
    delivery_enabled: false,
    smtp_host: "",
    smtp_port: 587,
    smtp_username: "",
    smtp_password: "",
    password_configured: false,
    smtp_use_tls: true,
    smtp_from_email: "",
    smtp_from_name: "",
  });

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const data = await loadEmailDelivery();
      if (data) {
        setForm({
          delivery_enabled: Boolean(data.delivery_enabled),
          smtp_host: data.smtp_host || "",
          smtp_port: Number(data.smtp_port) || 587,
          smtp_username: data.smtp_username || "",
          smtp_password: "", // Never returned by backend for security
          password_configured: Boolean(data.password_configured),
          smtp_use_tls: data.smtp_use_tls !== undefined ? Boolean(data.smtp_use_tls) : true,
          smtp_from_email: data.smtp_from_email || "",
          smtp_from_name: data.smtp_from_name || "",
        });
      }
    } catch {
      toast.error("Failed to Load Email Delivery Configuration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSettings();
  }, []);

  useEffect(() => {
    if (userEmail && !testEmailRecipient) {
      setTestEmailRecipient(userEmail);
    }
  }, [userEmail, testEmailRecipient]);

  const handleApplyPreset = (preset) => {
    if (preset === "gmail") {
      setForm((prev) => ({
        ...prev,
        smtp_host: "smtp.gmail.com",
        smtp_port: 587,
        smtp_use_tls: true,
      }));
      toast.info("Applied Google / Gmail SMTP Preset (Port 587 with TLS).");
    } else if (preset === "office365") {
      setForm((prev) => ({
        ...prev,
        smtp_host: "smtp.office365.com",
        smtp_port: 587,
        smtp_use_tls: true,
      }));
      toast.info("Applied Microsoft Office 365 SMTP Preset (Port 587 with TLS).");
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setTestResult(null);
    try {
      const updated = await saveEmailDelivery({
        delivery_enabled: form.delivery_enabled,
        smtp_host: form.smtp_host.trim(),
        smtp_port: Number(form.smtp_port) || 587,
        smtp_username: form.smtp_username.trim(),
        smtp_password: form.smtp_password.trim(),
        smtp_use_tls: form.smtp_use_tls,
        smtp_from_email: form.smtp_from_email.trim(),
        smtp_from_name: form.smtp_from_name.trim(),
      });
      setForm((prev) => ({
        ...prev,
        ...updated,
        smtp_password: "",
        password_configured: Boolean(updated.password_configured),
      }));
      toast.success("Email Configuration Saved Successfully!");
    } catch (err) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to save email settings";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!testEmailRecipient || !testEmailRecipient.includes("@")) {
      toast.error("Please Enter a Valid Recipient Email Address for the Test.");
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testEmailDelivery(testEmailRecipient.trim(), {
        delivery_enabled: form.delivery_enabled,
        smtp_host: form.smtp_host.trim(),
        smtp_port: Number(form.smtp_port) || 587,
        smtp_username: form.smtp_username.trim(),
        smtp_password: form.smtp_password.trim(),
        smtp_use_tls: form.smtp_use_tls,
        smtp_from_email: form.smtp_from_email.trim(),
        smtp_from_name: form.smtp_from_name.trim(),
      });
      setTestResult({
        success: true,
        message: `Test email sent successfully to ${res.to_email || testEmailRecipient}! Please check your inbox.`,
      });
      toast.success("Test Email Delivered Successfully!");
    } catch (err) {
      const msg = err?.response?.data?.detail || err?.message || "SMTP delivery failed";
      setTestResult({
        success: false,
        message: msg,
      });
      toast.error(`SMTP Test Failed: ${msg}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Configuration Card */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Mail className="size-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900">Email Delivery & SMTP Configuration</h2>
              {form.delivery_enabled ? (
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold text-[11px]">
                  Active &middot; SMTP Delivery ON
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 font-semibold text-[11px]">
                  Disabled &middot; Console Logs Only
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure SMTP credentials, app keys, and sender details for system invitations, password resets, and transaction alerts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchSettings}
              disabled={loading}
              className="h-8 gap-1.5 border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
              <span>Reset</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={saving || loading}
              className="h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white px-4 shadow-2xs"
            >
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </div>

        {/* 1. Delivery Switch Banner */}
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/80 p-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800">EMAIL DELIVERY</span>
              <span className="text-[11px] font-semibold text-blue-600">
                {form.delivery_enabled ? "Enabled" : "Disabled"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              When enabled, WMS sends outbound emails via SMTP. When disabled, emails are simulated and logged locally for development.
            </p>
          </div>
          <Switch
            checked={form.delivery_enabled}
            onCheckedChange={(checked) => setForm((f) => ({ ...f, delivery_enabled: checked }))}
          />
        </div>

        {/* Quick Presets */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Sparkles className="size-3 text-amber-500" />
            <span>Quick Provider Presets</span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleApplyPreset("gmail")}
              className="h-7 text-xs border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300"
            >
              Google / Gmail (smtp.gmail.com:587)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleApplyPreset("office365")}
              className="h-7 text-xs border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300"
            >
              Microsoft Office 365 (smtp.office365.com:587)
            </Button>
          </div>
        </div>

        {/* 2. SMTP Server Configuration */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5 border-b border-slate-100 pb-1.5">
            <Server className="size-3.5 text-blue-600" />
            <span>SMTP Server Connection</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">
                SMTP Host <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                value={form.smtp_host}
                onChange={(e) => setForm((f) => ({ ...f, smtp_host: e.target.value }))}
                placeholder="e.g. smtp.gmail.com"
                className="h-8 text-xs font-mono border-slate-200"
              />
              <p className="text-[10px] text-slate-400">Hostname or IP Address of Your Mail Server</p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">
                SMTP Port <span className="text-rose-500">*</span>
              </label>
              <Input
                type="number"
                value={form.smtp_port}
                onChange={(e) => setForm((f) => ({ ...f, smtp_port: Number(e.target.value) || 587 }))}
                placeholder="587"
                className="h-8 text-xs font-mono border-slate-200 text-center font-bold"
              />
              <p className="text-[10px] text-slate-400">587 (STARTTLS) or 465 (SSL)</p>
            </div>
          </div>
        </div>

        {/* 3. Authentication & App Key */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5 border-b border-slate-100 pb-1.5">
            <Key className="size-3.5 text-blue-600" />
            <span>Authentication & App Key (Credentials)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">
                SMTP Username / Account Email <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                value={form.smtp_username}
                onChange={(e) => setForm((f) => ({ ...f, smtp_username: e.target.value }))}
                placeholder="e.g. alerts@company.com"
                className="h-8 text-xs font-mono border-slate-200"
              />
              <p className="text-[10px] text-slate-400">Account Login or Full Email Address</p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-700">
                  App Key / App Password <span className="text-rose-500">*</span>
                </label>
                {form.password_configured && (
                  <Badge variant="outline" className="text-[9px] bg-emerald-50 text-emerald-700 border-emerald-200 font-medium">
                    Key Configured
                  </Badge>
                )}
              </div>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={form.smtp_password}
                  onChange={(e) => setForm((f) => ({ ...f, smtp_password: e.target.value }))}
                  placeholder={form.password_configured ? "•••••••••••• (Leave blank to keep current key)" : "Enter 16-character App Password"}
                  className="h-8 pr-9 text-xs font-mono border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
              <p className="text-[10px] text-slate-500 flex items-center gap-1">
                <HelpCircle className="size-3 text-slate-400 shrink-0" />
                <span>
                  For Gmail, generate an <strong>App Password</strong> in Google Account Security.
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Switch
              checked={form.smtp_use_tls}
              onCheckedChange={(checked) => setForm((f) => ({ ...f, smtp_use_tls: checked }))}
            />
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-slate-800">Use TLS / STARTTLS Encryption</span>
              <p className="text-[10px] text-slate-500">
                Recommended for port 587 (Gmail, Office 365, AWS SES, SendGrid).
              </p>
            </div>
          </div>
        </div>

        {/* 4. Sender Information */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5 border-b border-slate-100 pb-1.5">
            <ShieldCheck className="size-3.5 text-blue-600" />
            <span>Sender Information</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">Sender "From" Email</label>
              <Input
                type="email"
                value={form.smtp_from_email}
                onChange={(e) => setForm((f) => ({ ...f, smtp_from_email: e.target.value }))}
                placeholder={form.smtp_username || "noreply@company.com"}
                className="h-8 text-xs font-mono border-slate-200"
              />
              <p className="text-[10px] text-slate-400">Leave Blank to Use the SMTP Username Email</p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">Sender "From" Name</label>
              <Input
                type="text"
                value={form.smtp_from_name}
                onChange={(e) => setForm((f) => ({ ...f, smtp_from_name: e.target.value }))}
                placeholder="WMS Notification System"
                className="h-8 text-xs border-slate-200"
              />
              <p className="text-[10px] text-slate-400">Display Name Shown in the Recipient Inbox</p>
            </div>
          </div>
        </div>

        {/* Bottom Save Bar */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={saving || loading}
            className="h-8 bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white px-5 shadow-2xs"
          >
            {saving ? "Saving Changes..." : "Save Email Configuration"}
          </Button>
        </div>
      </div>

      {/* Test Connection Card */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Send className="size-4 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">Send Test Email</h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Send an instant test email using your current form configuration to verify host connection, TLS handshake, and app key authentication before relying on it.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1">
            <Input
              type="email"
              value={testEmailRecipient}
              onChange={(e) => setTestEmailRecipient(e.target.value)}
              placeholder="recipient@example.com"
              className="h-9 text-xs border-slate-200"
            />
          </div>

          <Button
            type="button"
            onClick={handleSendTest}
            disabled={testing || !testEmailRecipient}
            className="h-9 gap-1.5 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white px-4 shrink-0 shadow-2xs"
          >
            {testing ? (
              <>
                <RefreshCw className="size-3.5 animate-spin" />
                <span>Sending Test Email...</span>
              </>
            ) : (
              <>
                <Send className="size-3.5 text-blue-400" />
                <span>Send Test Email</span>
              </>
            )}
          </Button>
        </div>

        {testResult && (
          <div
            className={cn(
              "rounded-lg p-3 text-xs flex items-start gap-2.5",
              testResult.success
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            )}
          >
            {testResult.success ? (
              <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="size-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="font-semibold">{testResult.success ? "Success" : "Delivery Error"}</p>
              <p className="text-[11px] mt-0.5 leading-relaxed">{testResult.message}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

