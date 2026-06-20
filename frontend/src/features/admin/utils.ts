import { ApiError } from "../../lib/api";
import type { CatalogModuleItem } from "../../types/api";

export interface FlattenedPermissionRow {
  id: number | null;
  action: string;
  code: string;
  description: string | null;
  moduleTitle: string;
  tabTitle: string;
}

export function renderAdminError(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    return caught.message;
  }

  if (caught instanceof Error) {
    return caught.message;
  }

  return fallback;
}

export function flattenPermissionCatalog(modules: CatalogModuleItem[]): FlattenedPermissionRow[] {
  return modules.flatMap((module) =>
    module.tabs.flatMap((tab) =>
      tab.permissions.map((permission) => ({
        ...permission,
        moduleTitle: module.title,
        tabTitle: tab.title,
      })),
    ),
  );
}
