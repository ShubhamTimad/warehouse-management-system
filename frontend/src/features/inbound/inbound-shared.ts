import type {
  PendingLabelItemPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
  WarehouseLabelPublic,
  WarehouseTaskPublic,
} from "@/types/api";
import type { LabelPrintTarget } from "@/pages/workspace/workspace-types";
import { formatDate, formatQuantityWithUom, parseQuantityValue } from "@/pages/workspace/workspace-shared";

function formatLabelTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function buildLabelPrintTarget(
  item: WarehouseDocumentItemPublic,
  document: WarehouseDocumentPublic | null,
  options?: { requestedBy?: string | null; previewMoment?: string },
): LabelPrintTarget {
  const previewMoment = options?.previewMoment ?? new Date().toISOString();
  const documentNo = document?.document_no ?? item.document_no ?? "-";
  const quantity = item.open_quantity ?? item.quantity;

  return {
    documentNo,
    itemId: item.id,
    lineNo: item.external_item_ref ?? String(item.line_no),
    materialCode: item.material_code,
    materialName: item.material_name,
    batchCode: item.batch_code,
    suNo: item.su_no,
    quantity,
    uom: item.uom,
    poNumber: document?.external_reference_no ?? "-",
    requestedBy: options?.requestedBy ?? "-",
    supplierCode: document?.supplier_code ?? "-",
    supplierName: document?.supplier_name ?? "-",
    grDate: formatDate(document?.document_date ?? document?.posting_date ?? null),
    labelDate: formatDate(previewMoment),
    labelTime: formatLabelTime(previewMoment),
    qrPayload: [
      documentNo,
      item.material_code,
      quantity,
      item.uom,
      item.batch_code ?? "",
      item.su_no ?? "",
    ].join("|"),
  };
}

export function buildLabelPrintTargetFromLabel(
  label: WarehouseLabelPublic,
  document: WarehouseDocumentPublic | null,
  options?: { requestedBy?: string | null; previewMoment?: string },
): LabelPrintTarget {
  const previewMoment = options?.previewMoment ?? new Date().toISOString();
  const documentNo = label.document_no ?? document?.document_no ?? "-";
  const quantity = label.quantity;

  return {
    documentNo,
    itemId: label.document_item_id ?? label.id,
    lineNo: label.line_no != null ? String(label.line_no) : "-",
    materialCode: label.material_code,
    materialName: label.material_name,
    batchCode: label.batch_code,
    suNo: label.su_no,
    quantity,
    uom: label.uom,
    poNumber: document?.external_reference_no ?? "-",
    requestedBy: options?.requestedBy ?? "-",
    supplierCode: document?.supplier_code ?? "-",
    supplierName: document?.supplier_name ?? "-",
    grDate: formatDate(document?.document_date ?? document?.posting_date ?? null),
    labelDate: formatDate(previewMoment),
    labelTime: formatLabelTime(previewMoment),
    qrPayload:
      label.qrcode_value
      ?? [
        documentNo,
        label.material_code,
        quantity,
        label.uom,
        label.batch_code ?? "",
        label.su_no ?? "",
      ].join("|"),
  };
}

export function getActiveLabelItemIds(labels: WarehouseLabelPublic[]): Set<string> {
  return new Set(
    labels
      .filter((label) => label.status.trim().toUpperCase() === "ACTIVE" && label.document_item_id)
      .map((label) => label.document_item_id as string),
  );
}

export function getPrintablePendingItems(
  pendingPrintItems: PendingLabelItemPublic[],
  labels: WarehouseLabelPublic[],
): PendingLabelItemPublic[] {
  const printedItemIds = getActiveLabelItemIds(labels);
  return pendingPrintItems.filter(
    (item) => !printedItemIds.has(item.item_id) && (item.printed_labels ?? 0) === 0,
  );
}

export interface LabelPrintReceiptSummary {
  documentId: string;
  documentNo: string;
  postingDate: string | null;
  supplierLabel: string;
  pendingItemCount: number;
  pendingQuantityDisplay: string;
  searchText: string;
}

export function buildLabelPrintReceiptSummaries(
  printablePendingItems: PendingLabelItemPublic[],
  goodsReceipts: WarehouseDocumentPublic[],
): LabelPrintReceiptSummary[] {
  if (printablePendingItems.length === 0) {
    return [];
  }

  const receiptLookup = new Map(goodsReceipts.map((document) => [document.id, document]));
  const grouped = new Map<string, PendingLabelItemPublic[]>();

  for (const item of printablePendingItems) {
    const bucket = grouped.get(item.document_id) ?? [];
    bucket.push(item);
    grouped.set(item.document_id, bucket);
  }

  return Array.from(grouped.entries())
    .map(([documentId, items]) => {
      const document = receiptLookup.get(documentId);
      const pendingQuantity = items.reduce(
        (total, item) => total + parseQuantityValue(item.open_quantity ?? item.quantity),
        0,
      );
      const uom = items[0]?.uom ?? document?.quantity_uom ?? null;
      const supplierName = document?.supplier_name ?? "";
      const supplierCode = document?.supplier_code ?? "";
      const documentNo = document?.document_no ?? items[0]?.document_no ?? documentId;

      return {
        documentId,
        documentNo,
        postingDate: document?.posting_date ?? document?.document_date ?? null,
        supplierLabel: supplierName || supplierCode || "—",
        pendingItemCount: items.length,
        pendingQuantityDisplay: formatQuantityWithUom(String(pendingQuantity), uom),
        searchText: [
          documentNo,
          document?.external_reference_no ?? "",
          supplierCode,
          supplierName,
          document?.plant_code ?? "",
          document?.warehouse_code ?? "",
          ...(document?.material_codes ?? []),
          ...items.map((item) => item.material_code),
        ]
          .join(" ")
          .toLowerCase(),
      };
    })
    .sort((left, right) => left.documentNo.localeCompare(right.documentNo));
}

export function pendingLabelItemToDocumentItem(
  pending: PendingLabelItemPublic,
  loaded?: WarehouseDocumentItemPublic,
): WarehouseDocumentItemPublic {
  if (loaded && loaded.id === pending.item_id) {
    return loaded;
  }

  return {
    id: pending.item_id,
    document_id: pending.document_id,
    document_no: pending.document_no,
    document_type: pending.document_type,
    line_no: pending.line_no,
    material_id: pending.material_id,
    material_code: pending.material_code,
    material_name: pending.material_name,
    is_batch_managed: pending.batch_id != null,
    is_serial_managed: false,
    batch_id: pending.batch_id,
    batch_code: pending.batch_code,
    storage_unit_id: pending.storage_unit_id,
    su_no: pending.su_no,
    from_bin_id: null,
    from_bin_code: null,
    to_bin_id: null,
    to_bin_code: null,
    from_plant_id: null,
    from_plant_code: null,
    from_plant_name: null,
    to_plant_id: null,
    to_plant_code: null,
    to_plant_name: null,
    quantity: pending.quantity,
    open_quantity: pending.open_quantity,
    processed_quantity: "0",
    uom: pending.uom,
    movement_type_id: null,
    movement_code: null,
    movement_name: null,
    external_item_ref: null,
    item_text: null,
    status: pending.status,
    meta_json: null,
    created_at: "",
    updated_at: "",
  };
}

export function resolveLabelPrintLineItems(
  documentId: string,
  pendingPrintItems: PendingLabelItemPublic[],
  goodsReceiptItems: WarehouseDocumentItemPublic[],
): WarehouseDocumentItemPublic[] {
  const itemLookup = new Map(goodsReceiptItems.map((item) => [item.id, item]));

  return pendingPrintItems
    .filter((item) => item.document_id === documentId)
    .sort((left, right) => left.line_no - right.line_no)
    .map((pending) => pendingLabelItemToDocumentItem(pending, itemLookup.get(pending.item_id)));
}

export function resolveLabelPrintDocument(
  summary: LabelPrintReceiptSummary,
  goodsReceipts: WarehouseDocumentPublic[],
): WarehouseDocumentPublic {
  return (
    goodsReceipts.find((document) => document.id === summary.documentId) ?? {
      id: summary.documentId,
      document_no: summary.documentNo,
      document_type: "GOODS_RECEIPT",
      status: "OPEN",
      plant_id: 0,
      plant_code: null,
      plant_name: null,
      warehouse_id: null,
      warehouse_code: null,
      warehouse_name: null,
      source_system: "WHMS",
      external_reference_no: null,
      posting_date: summary.postingDate,
      document_date: summary.postingDate,
      supplier_id: null,
      supplier_code: null,
      supplier_name: summary.supplierLabel === "—" ? null : summary.supplierLabel,
      requested_by_user_id: null,
      approved_by_user_id: null,
      remarks: null,
      meta_json: null,
      item_count: summary.pendingItemCount,
      open_item_count: summary.pendingItemCount,
      total_quantity: "0",
      quantity_uom: null,
      material_codes: [],
      movement_codes: [],
      created_at: "",
      updated_at: "",
    }
  );
}

export function managementTypeLabel(item: WarehouseDocumentItemPublic): string {
  if (item.is_serial_managed) return "Serial";
  if (item.is_batch_managed || item.batch_id) return "Batch";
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
