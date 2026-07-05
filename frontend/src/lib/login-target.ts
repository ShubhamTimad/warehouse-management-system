import type { UserMe } from "../types/api";
import { canAccessAdmin, canAccessWarehouse } from "./permissions";

export type LoginTarget = "admin" | "workspace";

export function parseLoginTarget(value: string | null | undefined): LoginTarget {
  return value === "admin" ? "admin" : "workspace";
}

export function getLoginRoute(target: LoginTarget): string {
  return target === "admin" ? "/admin/login" : "/workspace/login";
}

export function resolveAppRouteForUser(
  user: Pick<UserMe, "permissions" | "is_superuser">,
  preferredTarget?: LoginTarget,
): string {
  const canAdmin = canAccessAdmin(user.permissions, user.is_superuser);
  const canWorkspace = canAccessWarehouse(user.permissions, user.is_superuser);

  if (preferredTarget === "admin" && canAdmin) {
    return "/admin";
  }

  if (preferredTarget === "workspace" && canWorkspace) {
    return "/workspace";
  }

  if (canAdmin) {
    return "/admin";
  }

  if (canWorkspace) {
    return "/workspace";
  }

  return "/unauthorized";
}
