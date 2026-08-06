import {
  Factory,
  KeyRound,
  LayoutDashboard,
  Shield,
  Users,
} from "lucide-react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import {
  StorageCapacityDonutChart,
  GoodsReceiptTrendChart,
  TopMaterialsStockChart,
  OperationsTaskBacklogChart,
} from "@/components/dashboard/dashboard-charts";

import { ADMIN_TABS } from "../types";

function formatEnabled(value) {
  return value ? "Enabled" : "Disabled";
}

export function OverviewSection({
  usersCount = 0,
  rolesCount = 0,
  permissionCatalog = { modules: [] },
  plantsCount = 0,
  authPolicy = {},
  sessionIdle = {},
}) {
  const securityItems = [
    {
      label: "Password login",
      value: formatEnabled(authPolicy?.password_enabled),
    },
    { label: "MFA", value: formatEnabled(authPolicy?.mfa_enabled) },
    { label: "Captcha", value: formatEnabled(authPolicy?.captcha_enabled) },
    {
      label: "Idle timeout",
      value: `${sessionIdle?.idle_timeout_minutes ?? 30} minutes`,
    },
  ];

  const modulesCount = permissionCatalog?.modules?.length ?? 0;

  return (
    <>
      <KpiGrid>
        <KpiCard
          label="Total Users"
          value={usersCount.toLocaleString()}
          icon={Users}
          accent
        />
        <KpiCard
          label="Roles"
          value={rolesCount.toLocaleString()}
          icon={Shield}
        />
        <KpiCard
          label="Permission Groups"
          value={modulesCount.toLocaleString()}
          icon={KeyRound}
        />
        <KpiCard
          label="Plants"
          value={plantsCount.toLocaleString()}
          icon={Factory}
        />
      </KpiGrid>

      <div className="app-grid app-grid-2">
        <AdminPanel
          title="Security posture"
          description="Current authentication and session controls."
        >
          <div className="grid grid-cols-2 gap-3 p-5">
            {securityItems.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-border/70 bg-muted/15 p-3"
              >
                <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {item.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </AdminPanel>

        <AdminPanel
          title="Administration areas"
          description="Platform configuration separated from warehouse execution."
        >
          <ul className="space-y-2 p-5">
            {ADMIN_TABS.map((tab) => (
              <li
                key={tab.key}
                className="rounded-lg border border-border/70 bg-background/60 p-3"
              >
                <p className="text-sm font-semibold text-foreground">
                  {tab.title}
                </p>
                <p className="text-xs text-muted-foreground">{tab.subtitle}</p>
              </li>
            ))}
          </ul>
        </AdminPanel>
      </div>

      {/* Interactive Telemetry & Monitoring Graph Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">
        <StorageCapacityDonutChart occupiedCount={18} emptyCount={32} />
        <GoodsReceiptTrendChart />
        <TopMaterialsStockChart />
        <OperationsTaskBacklogChart putawayTasksCount={5} />
      </div>
    </>
  );
}
