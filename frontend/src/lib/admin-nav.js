import {
  canAccessAdmin,
  hasAnyPermission,
  hasPermission,
} from "@/lib/permissions";

const ALL_ADMIN_TABS = [
  "overview",
  "masters",
  "materials",
  "users",
  "roles",
  "permissions",
  "settings",
];

export const ADMIN_NAV_ITEMS = [
  {
    key: "admin-masters",
    tab: "masters",
    label: "Master Setup",
    pageKey: "admin-masters",
  },
  { key: "admin-users", tab: "users", label: "Users", pageKey: "admin-users" },
  { key: "admin-roles", tab: "roles", label: "Roles", pageKey: "admin-roles" },
  {
    key: "admin-permissions",
    tab: "permissions",
    label: "Permissions",
    pageKey: "admin-permissions",
  },
  {
    key: "admin-settings",
    tab: "settings",
    label: "Settings",
    pageKey: "admin-settings",
  },
];

export const WORKSPACE_ADMIN_EMBED_PAGE_KEYS = ADMIN_NAV_ITEMS.filter((item) =>
  item.pageKey.startsWith("admin-"),
).map((item) => item.pageKey);

export function isAdminTab(value) {
  return ALL_ADMIN_TABS.includes(value);
}

export function canAccessAdminTab(permissions, isSuperuser, tab) {
  if (isSuperuser) {
    return true;
  }

  switch (tab) {
    case "overview":
      return canAccessAdmin(permissions, false);
    case "users":
      return hasPermission(permissions, "users.view");
    case "roles":
      return hasPermission(permissions, "roles.view");
    case "permissions":
      return hasPermission(permissions, "permissions.view");
    case "settings":
      return hasAnyPermission(permissions, [
        "settings.view",
        "settings.update",
        "auth_policy.view",
        "auth_policy.update",
      ]);
    case "masters":
      return hasAnyPermission(permissions, [
        "org_units.view",
        "warehouse.view",
        "storage_location.view",
        "station.view",
        "rack.view",
        "level.view",
        "bin.view",
        "purchase_order.view",
      ]);
    case "materials":
      return hasAnyPermission(permissions, [
        "warehouse.view",
        "warehouse_ops.materials.view",
      ]);
    default:
      return false;
  }
}

export function getVisibleAdminNavItems(permissions, isSuperuser) {
  return ADMIN_NAV_ITEMS.filter((item) =>
    canAccessAdminTab(permissions, isSuperuser, item.tab),
  ).map((item) => ({
    key: item.key,
    label: item.label,
    pageKey: item.pageKey,
  }));
}

export function adminTabForWorkspacePage(pageKey) {
  return ADMIN_NAV_ITEMS.find((item) => item.pageKey === pageKey)?.tab ?? null;
}

export function isWorkspaceAdminEmbedPage(pageKey) {
  return WORKSPACE_ADMIN_EMBED_PAGE_KEYS.includes(pageKey);
}
