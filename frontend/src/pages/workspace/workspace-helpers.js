import { ApiError } from "@/lib/api";
import { parseQuantityValue } from "./workspace-shared";

/** Normalize a warehouse code for scope comparisons. */
export function normalizeWarehouseCode(value) {
  return String(value || "").trim().toUpperCase();
}

/**
 * Resolve which warehouse codes the current user may see.
 * - Active header WH wins when set.
 * - Else role WH scope (when restricted).
 * - Else null = unrestricted (all warehouses).
 */
export function resolveAllowedWarehouseCodes({
  activeWarehouseCode = "",
  user = null,
} = {}) {
  const active = normalizeWarehouseCode(activeWarehouseCode);
  if (active) return new Set([active]);

  if (
    user?.warehouse_scope_all === false &&
    Array.isArray(user?.warehouses) &&
    user.warehouses.length
  ) {
    return new Set(
      user.warehouses
        .map((warehouse) => normalizeWarehouseCode(warehouse.warehouse_code))
        .filter(Boolean),
    );
  }

  return null;
}

export function warehouseCodeInScope(warehouseCode, allowedCodes) {
  if (!allowedCodes || allowedCodes.size === 0) return true;
  const code = normalizeWarehouseCode(warehouseCode);
  return Boolean(code) && allowedCodes.has(code);
}

export function filterRowsByWarehouseScope(rows, allowedCodes, getCode) {
  if (!Array.isArray(rows)) return [];
  if (!allowedCodes || allowedCodes.size === 0) return rows;
  return rows.filter((row) => warehouseCodeInScope(getCode(row), allowedCodes));
}

export function buildTransferBinDetailsFromQuant(quant) {
  if (!quant?.bin_code) {
    return null;
  }

  return {
    bin_code: quant.bin_code,
    bin_name: null,
    plant_code: quant.plant_code,
    plant_name: quant.plant_name,
    warehouse_code: quant.warehouse_code,
    warehouse_name: quant.warehouse_name,
    storage_location_code: quant.storage_location_code,
    storage_location_name: quant.storage_location_name,
    storage_type_code: quant.storage_type_code,
    storage_type_name: quant.storage_type_name,
  };
}

export function buildTransferBinDetailsFromLookup(bin) {
  return {
    bin_code: bin.bin_code,
    bin_name: bin.bin_name,
    plant_code: bin.plant_code,
    plant_name: bin.plant_name,
    warehouse_code: bin.warehouse_code,
    warehouse_name: bin.warehouse_name,
    storage_location_code: bin.storage_location_code,
    storage_location_name: bin.storage_location_name,
    storage_type_code: bin.storage_type_code,
    storage_type_name: bin.storage_type_name,
  };
}

export function formatRemainingTransferQuantity(quantity) {
  return quantity.toFixed(3).replace(/\.?0+$/, "");
}

export function applyTransferredQuantityToQuants(
  quants,
  selectedQuantId,
  transferredQuantity,
) {
  if (
    !selectedQuantId ||
    !Number.isFinite(transferredQuantity) ||
    transferredQuantity <= 0
  ) {
    return quants;
  }

  return quants.reduce((next, quant) => {
    if (quant.id !== selectedQuantId) {
      next.push(quant);
      return next;
    }

    const remainingQuantity =
      Number.parseFloat(quant.available_qty) - transferredQuantity;
    if (!Number.isFinite(remainingQuantity) || remainingQuantity <= 0) {
      return next;
    }

    next.push({
      ...quant,
      available_qty: formatRemainingTransferQuantity(remainingQuantity),
    });
    return next;
  }, []);
}

export function formatLabelQuantity(quantity, uom) {
  const parsed = Number.parseFloat(quantity);
  const formatted = Number.isFinite(parsed)
    ? parsed.toFixed(3)
    : (quantity ?? "0.000");
  const cleanUom = (uom ?? "").trim();
  return cleanUom ? `${formatted} ${cleanUom}` : formatted;
}

export function initialsFromName(value) {
  if (!value) {
    return "WU";
  }

  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return initials || "WU";
}

export function titleCaseWords(value) {
  if (!value) {
    return "-";
  }

  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatTime(value) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function readMetaText(meta, key) {
  const value = meta?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function getTaskRemainingQuantity(task) {
  if (!task) {
    return 0;
  }

  return Math.max(
    0,
    parseQuantityValue(task.planned_qty) -
    parseQuantityValue(task.confirmed_qty),
  );
}

export function getSuggestedPutawayConfirmQty(task) {
  if (!task) {
    return "";
  }

  if (task.is_serial_managed) {
    const validCount = Math.max(0, task.valid_serial_scan_count || 0);
    return validCount > 0 ? String(validCount) : "";
  }

  return "";
}

export function buildNextSerialQrPayload(task) {
  if (
    !task?.is_serial_managed ||
    !task.material_qr_payload ||
    !task.required_scan_count
  ) {
    return null;
  }

  const nextSequence = task.valid_serial_scan_count + 1;
  if (nextSequence > task.required_scan_count) {
    return null;
  }

  return `${task.material_qr_payload}|SER|${String(nextSequence).padStart(4, "0")}`;
}

export function renderError(caught, fallback) {
  let message = "";
  if (caught instanceof ApiError) {
    if (
      caught.status === 401 ||
      caught.message === "Not authenticated" ||
      caught.message === "Invalid or expired token" ||
      caught.message === "session_idle"
    ) {
      return fallback;
    }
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
    // Sanitize any accidental HTML returned by web servers/proxies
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

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function workspaceNavIconName(pageKey) {
  switch (pageKey) {
    case "overview":
      return "dashboard";
    case "goods-receipts":
      return "goods-receipt";
    case "quality-inspection":
      return "quality-inspection";
    case "label-print":
      return "label-print";
    case "reprint":
      return "reprint";
    case "putaway":
      return "putaway";
    case "stock-view":
      return "bin-stock";
    case "empty-bins":
      return "empty-bin";
    case "bin-transfer":
      return "bin-transfer";
    case "storage-location-transfer":
      return "storage-transfer";
    case "warehouse-transfer":
      return "warehouse-transfer";
    case "plant-transfer":
      return "plant-transfer";
    case "issue-documents":
      return "issue-document";
    case "issue-order":
    case "issue-reservation":
      return "issue-document";
    case "issue-execution":
      return "issue-execution";
    case "return-reservation":
      return "return";
    case "return-order":
      return "return";
    case "supplier-return":
      return "return";
    case "physical-inventory":
    case "physical-documents":
    case "physical-counts":
      return "physical-inventory";
    case "reports":
      return "reports";
    default:
      return "dashboard";
  }
}

export function firstDefinedText(...values) {
  for (const value of values) {
    if (value && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

export function isOpenDocumentStatus(status) {
  return ["OPEN", "IN_PROGRESS"].includes(status.toUpperCase());
}

export function findOpenIssueDocumentForOrder(order, documents) {
  if (!order || !Array.isArray(documents)) return null;
  const orderNo = order.order_number?.trim()?.toLowerCase();
  const orderId = String(order.id);

  return (
    documents.find(
      (doc) =>
        isOpenDocumentStatus(doc.status) &&
        ((doc.external_reference_no && doc.external_reference_no.trim().toLowerCase() === orderNo) ||
          (doc.meta_json?.warehouse_order_number &&
            doc.meta_json.warehouse_order_number.trim().toLowerCase() === orderNo) ||
          (doc.meta_json?.warehouse_order_id &&
            String(doc.meta_json.warehouse_order_id) === orderId)),
    ) ?? null
  );
}

export function findOpenIssueDocumentForReservation(reservation, documents) {
  if (!reservation || !Array.isArray(documents)) return null;
  const resNo = reservation.reservation_number?.trim()?.toLowerCase();
  const resId = String(reservation.id);

  return (
    documents.find(
      (doc) =>
        isOpenDocumentStatus(doc.status) &&
        ((doc.external_reference_no && doc.external_reference_no.trim().toLowerCase() === resNo) ||
          (doc.meta_json?.warehouse_reservation_number &&
            doc.meta_json.warehouse_reservation_number.trim().toLowerCase() === resNo) ||
          (doc.meta_json?.warehouse_reservation_id &&
            String(doc.meta_json.warehouse_reservation_id) === resId)),
    ) ?? null
  );
}

const WORKSPACE_PAGE_KEYS = [
  "overview",
  "goods-receipts",
  "quality-inspection",
  "label-print",
  "reprint",
  "putaway",
  "warehouse-map",
  "map",
  "stock-view",
  "empty-bins",
  "empty-bin",
  "bin-transfer",
  "storage-location-transfer",
  "warehouse-transfer",
  "transfer-order",
  "plant-transfer",
  "warehouse-orders",
  "warehouse-order",
  "warehouse-reservations",
  "warehouse-reservation",
  "issue-documents",
  "issue-order",
  "issue-reservation",
  "issue-execution",
  "return-reservation",
  "return-order",
  "supplier-return",
  "physical-inventory",
  "reports",
  "physical-documents",
  "physical-counts",
  "material-master",
  "admin-masters",
  "admin-users",
  "admin-roles",
  "admin-permissions",
  "admin-settings",
  "admin-integration",
];

export function isWorkspacePageKey(key) {
  return WORKSPACE_PAGE_KEYS.includes(key);
}
