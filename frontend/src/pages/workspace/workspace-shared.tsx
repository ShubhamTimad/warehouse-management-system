import { AdminPillBadge, type AdminPillTone } from "@/components/layout/admin-ui";

function statusTone(status: string | null | undefined): AdminPillTone {
  const normalized = (status ?? "").toLowerCase();

  if (
    normalized.includes("completed") ||
    normalized.includes("verified") ||
    normalized.includes("stored") ||
    normalized.includes("counted") ||
    normalized.includes("active")
  ) {
    return "success";
  }

  if (normalized.includes("open") || normalized.includes("in_progress") || normalized.includes("created")) {
    return "primary";
  }

  if (normalized.includes("pending") || normalized.includes("partial") || normalized.includes("draft")) {
    return "warning";
  }

  if (normalized.includes("blocked") || normalized.includes("cancel") || normalized.includes("error")) {
    return "danger";
  }

  return "neutral";
}

export function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

export function formatDateTime(value: string | null): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function normalizeStatus(status: string | null | undefined): string {
  if (!status) {
    return "Unknown";
  }

  return status.replace(/_/g, " ");
}

export function parseQuantityValue(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatUomDisplay(uom: string | null | undefined): string {
  const normalized = (uom ?? "").trim().toUpperCase();
  if (!normalized) {
    return "—";
  }
  if (normalized === "EA" || normalized === "UNIT") {
    return "Per unit";
  }
  return (uom ?? "").trim();
}

export function normalizeUomForForm(uom: string | null | undefined): string {
  const normalized = (uom ?? "").trim().toUpperCase();
  if (normalized === "EA" || normalized === "UNIT") {
    return "UNIT";
  }
  return normalized || "UNIT";
}

export function resolveGoodsReceiptLineUom(uom: string, baseUom: string): string {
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

export function formatQuantityWithUom(quantity: string | null | undefined, uom: string | null | undefined): string {
  const parsed = parseQuantityValue(quantity);
  const formatted = Number.isInteger(parsed)
    ? parsed.toLocaleString()
    : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });

  if (!uom) {
    return formatted;
  }

  return `${formatted} ${formatUomDisplay(uom)}`;
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  return <AdminPillBadge tone={statusTone(status)}>{normalizeStatus(status)}</AdminPillBadge>;
}
