function statusTone(status: string | null | undefined): "success" | "warning" | "danger" | "active" | "neutral" {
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
    return "active";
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

export function StatusBadge({ status }: { status: string | null | undefined }) {
  return <span className={`status-badge status-badge--${statusTone(status)}`}>{normalizeStatus(status)}</span>;
}
