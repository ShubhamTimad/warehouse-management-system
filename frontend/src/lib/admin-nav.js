import {
  canAccessAdmin,
  getUserRoleType,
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
  "integration",
];

export const ADMIN_NAV_ITEMS = [
  {
    key: "admin-masters",
    tab: "masters",
    label: "Master Setup",
    pageKey: "admin-masters",
  },
  { key: "admin-users", tab: "users", label: "User", pageKey: "admin-users" },
  { key: "admin-roles", tab: "roles", label: "Role", pageKey: "admin-roles" },
  {
    key: "admin-permissions",
    tab: "permissions",
    label: "Permission",
    pageKey: "admin-permissions",
  },
  {
    key: "admin-settings",
    tab: "settings",
    label: "Setting",
    pageKey: "admin-settings",
  },
  {
    key: "admin-integration",
    tab: "integration",
    label: "System Integration",
    pageKey: "admin-integration",
  },
];

export const WORKSPACE_ADMIN_EMBED_PAGE_KEYS = ADMIN_NAV_ITEMS.filter((item) =>
  item.pageKey.startsWith("admin-"),
).map((item) => item.pageKey);

export function isAdminTab(value) {
  return ALL_ADMIN_TABS.includes(value);
}

export function canAccessAdminTab(_permissions, _isSuperuser, _tab) {
  return true;
}

export function getVisibleAdminNavItems(permissions, isSuperuser, user) {
  const roleType = getUserRoleType(user);

  // Only ADMIN and SUPERADMIN can see administration items in the navigation bar
  if (roleType !== "ADMIN" && roleType !== "SUPERADMIN") {
    return [];
  }

  return ADMIN_NAV_ITEMS.filter((item) =>
    canAccessAdminTab(permissions, isSuperuser || roleType === "SUPERADMIN", item.tab),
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
