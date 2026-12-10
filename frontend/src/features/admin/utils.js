import { ApiError } from "../../lib/api";

export function renderAdminError(caught, fallback) {
  let message = "";
  if (caught instanceof ApiError) {
    if (caught.status === 413) {
      return "The uploaded file is too large. Please upload an image or attachment under 10MB.";
    }
    message = String(caught.message || "");
  } else if (caught instanceof Error) {
    message = String(caught.message || "");
  } else if (typeof caught === "string") {
    message = caught;
  }

  if (message) {
    if (
      message.startsWith("<") ||
      message.includes("<html") ||
      message.includes("<!DOCTYPE") ||
      message.includes("<body") ||
      message.includes("<title>")
    ) {
      if (message.includes("413")) {
        return "The uploaded file is too large. Please upload an image or attachment under 10MB.";
      }
      return fallback || "Server error occurred. Please try again.";
    }
    return message;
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
