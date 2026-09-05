import { AdminPillBadge } from "@/components/layout/admin-ui";

function statusTone(status) {
  const normalized = (status ?? "").toLowerCase();

  if (
    normalized.includes("completed") ||
    normalized.includes("verified") ||
    normalized.includes("stored") ||
    normalized.includes("counted") ||
    normalized.includes("active") ||
    normalized.includes("posted")
  ) {
    return "success";
  }

  if (
    normalized.includes("open") ||
    normalized.includes("in_progress") ||
    normalized.includes("created")
  ) {
    return "primary";
  }

  if (
    normalized.includes("pending") ||
    normalized.includes("partial") ||
    normalized.includes("draft")
  ) {
    return "warning";
  }

  if (
    normalized.includes("blocked") ||
    normalized.includes("cancel") ||
    normalized.includes("error")
  ) {
    return "danger";
  }

  return "neutral";
}

export function formatDate(value) {
  if (!value) {
    return "—";
  }

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [y, m, d] = value.trim().split("-");
    return `${d}/${m}/${y}`;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}/${month}/${year}`;
}

export function formatDateTime(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function normalizeStatus(status) {
  if (!status) {
    return "Unknown";
  }

  const normalized = String(status).replace(/_/g, " ").trim();
  // Warehouse order/reservation: never surface PARTIAL in UI
  if (normalized.toUpperCase() === "PARTIAL") {
    return "OPEN";
  }
  return normalized;
}

export function parseQuantityValue(value) {
  if (!value) {
    return 0;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatUomDisplay(uom) {
  const normalized = (uom ?? "").trim().toUpperCase();
  if (!normalized) {
    return "—";
  }
  if (normalized === "EA" || normalized === "UNIT" || normalized === "NOS" || normalized === "NO") {
    return "Unit";
  }
  return (uom ?? "").trim();
}

export function normalizeUomForForm(uom) {
  const normalized = (uom ?? "").trim().toUpperCase();
  if (normalized === "EA" || normalized === "UNIT") {
    return "UNIT";
  }
  return normalized || "UNIT";
}

export function resolveGoodsReceiptLineUom(uom, baseUom) {
  const normalizedUom = uom.trim().toUpperCase();
  const normalizedBase = baseUom.trim().toUpperCase();
  if (
    normalizedBase &&
    (normalizedUom === "UNIT" || normalizedUom === "EA") &&
    (normalizedBase === "UNIT" || normalizedBase === "EA")
  ) {
    return normalizedBase;
  }
  return normalizedUom;
}

export function formatQuantityWithUom(quantity, uom) {
  const parsed = parseQuantityValue(quantity);
  const formatted = Number.isInteger(parsed)
    ? parsed.toLocaleString()
    : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });

  if (!uom) {
    return formatted;
  }

  return `${formatted} ${formatUomDisplay(uom)}`;
}

export function StatusBadge({ status }) {
  return (
    <AdminPillBadge tone={statusTone(status)}>
      {normalizeStatus(status)}
    </AdminPillBadge>
  );
}

export function draftStatusTone(status) {
  return statusTone(status);
}
