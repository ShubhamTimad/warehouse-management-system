import type { WarehouseDocumentItemPublic, WarehouseTaskPublic } from "@/types/api";
import { formatQuantityWithUom, parseQuantityValue } from "@/pages/workspace/workspace-shared";

export function managementTypeLabel(item: WarehouseDocumentItemPublic): string {
  if (item.is_serial_managed) return "Serial";
  if (item.is_batch_managed) return "Batch";
  return "Standard";
}

export function formatItemQuantity(item: WarehouseDocumentItemPublic): string {
  return formatQuantityWithUom(item.quantity, item.uom);
}

export function getPutawayDocumentKey(task: WarehouseTaskPublic): string {
  return task.document_id ?? task.document_no ?? task.id;
}

export function getPutawayRemainingQuantity(task: WarehouseTaskPublic): number {
  return Math.max(0, parseQuantityValue(task.planned_qty) - parseQuantityValue(task.confirmed_qty));
}

export function putawayManagementLabel(task: WarehouseTaskPublic): string {
  if (task.is_serial_managed) return "Serial";
  if (task.is_batch_managed) return "Batch";
  return "Standard";
}

export function summarizePutawayDocumentStatus(tasks: WarehouseTaskPublic[]): string {
  if (tasks.length === 0) return "OPEN";

  const allClosed = tasks.every((task) => {
    const normalizedStatus = task.status.trim().toUpperCase();
    return ["CONFIRMED", "COMPLETED", "CLOSED"].includes(normalizedStatus) || getPutawayRemainingQuantity(task) <= 0;
  });
  if (allClosed) return "CLOSED";

  const anyInProgress = tasks.some((task) => {
    const normalizedStatus = task.status.trim().toUpperCase();
    return (
      normalizedStatus === "IN_PROGRESS" ||
      parseQuantityValue(task.confirmed_qty) > 0 ||
      task.valid_bin_scan_count > 0 ||
      task.valid_material_scan_count > 0 ||
      task.valid_serial_scan_count > 0
    );
  });

  return anyInProgress ? "IN_PROGRESS" : "OPEN";
}

export function escapeCsv(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const csv = [headers, ...rows].map((row) => row.map((cell) => escapeCsv(cell)).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
