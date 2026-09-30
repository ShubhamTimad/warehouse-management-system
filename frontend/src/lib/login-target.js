import { canAccessAdmin, canAccessWarehouse } from "./permissions";

export function parseLoginTarget(value) {
  return value === "admin" ? "admin" : "workspace";
}

export function getLoginRoute(target) {
  return target === "admin" ? "/admin/login" : "/workspace/login";
}

export function resolveAppRouteForUser(user, preferredTarget) {
  const canAdmin = canAccessAdmin(user.permissions, user.is_superuser);
  const canWorkspace = canAccessWarehouse(user.permissions, user.is_superuser, user);

  if (preferredTarget === "admin" && canAdmin) {
    return "/admin";
  }

  if (preferredTarget === "workspace" && canWorkspace) {
    return "/workspace";
  }

  if (canWorkspace) {
    return "/workspace";
  }

  if (canAdmin) {
    return "/admin";
  }

  return "/unauthorized";
}
