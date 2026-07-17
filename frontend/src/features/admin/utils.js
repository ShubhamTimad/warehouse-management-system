import { ApiError } from "../../lib/api";

export function renderAdminError(caught, fallback) {
  if (caught instanceof ApiError) {
    return caught.message;
  }

  if (caught instanceof Error) {
    return caught.message;
  }

  return fallback;
}

export function flattenPermissionCatalog(modules) {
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
