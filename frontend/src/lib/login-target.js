import { canAccessAdmin, canAccessWarehouse, getUserRoleType } from "./permissions";

export function parseLoginTarget(value) {
  return value === "admin" ? "admin" : "workspace";
}

export function getLoginRoute(target) {
  return target === "admin" ? "/admin/login" : "/workspace/login";
}

export function resolveAppRouteForUser(user, preferredTarget) {
  const roleType = getUserRoleType(user);

  if (roleType === "SUPERADMIN") {
    return "/workspace";
  }

  if (roleType === "ADMIN") {
    return "/workspace?page=admin-masters";
  }

  if (roleType === "WAREHOUSE_MANAGER") {
    return "/workspace";
  }

  const canWorkspace = canAccessWarehouse(user?.permissions, user?.is_superuser, user);
  const canAdmin = canAccessAdmin(user?.permissions, user?.is_superuser, user);

  if (canWorkspace) {
    return "/workspace";
  }

  if (canAdmin) {
    return "/workspace?page=admin-masters";
  }

  return "/unauthorized";
}
