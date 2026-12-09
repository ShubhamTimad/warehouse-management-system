import {formatLabelDate, formatLabelQuantity, isItemSerialManaged} from './label-print';
import {parseScannedQrText} from './qr-scan-parser';

export type TaskScanRecord = {
  id?: string;
  scan_type: string;
  scan_value: string;
  is_valid: boolean;
  message?: string;
  scanned_at?: string;
};

export type PutawayTaskItem = {
  id: string;
  task_no: string;
  task_type?: string;
  status: string;
  document_id?: string | null;
  document_no?: string | null;
  document_item_id?: string | null;
  line_no?: number | null;
  supplier_code?: string | null;
  supplier_name?: string | null;
  total_items?: number | null;
  material_id?: string | null;
  material_code?: string | null;
  material_name?: string | null;
  batch_id?: string | null;
  batch_code?: string | null;
  storage_unit_id?: string | null;
  su_no?: string | null;
  is_serial_managed?: boolean;
  is_batch_managed?: boolean;
  from_bin_id?: string | null;
  from_bin_code?: string | null;
  to_bin_id?: string | null;
  to_bin_code?: string | null;
  planned_qty?: number | string;
  confirmed_qty?: number | string;
  uom?: string | null;
  warehouse_id?: string | null;
  warehouse_code?: string | null;
  plant_code?: string | null;
  valid_bin_scan_count?: number;
  valid_material_scan_count?: number;
  valid_serial_scan_count?: number;
  scanned_serials?: string[];
  scans?: TaskScanRecord[];
};

export type PutawayDocumentSummary = {
  key: string;
  documentId: string | null;
  documentNo: string;
  postingDate: string | null;
  plantCode: string;
  warehouseCode: string;
  supplierCode: string;
  supplierName: string;
  totalLines: number;
  totalItems: number;
  pendingQuantity: number;
  pendingQuantityUom: string | null;
  pendingQuantityDisplay: string;
  status: string;
  tasks: PutawayTaskItem[];
};

export function parseQuantityValue(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') {
    return 0;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getPutawayRemainingQuantity(task: PutawayTaskItem): number {
  return Math.max(
    0,
    parseQuantityValue(task.planned_qty) -
      parseQuantityValue(task.confirmed_qty),
  );
}

export function getPutawayDocumentKey(task: PutawayTaskItem): string {
  return task.document_id ?? task.document_no ?? task.id;
}

export function getMaterialTrackingType(task: PutawayTaskItem): 'SERIAL' | 'BATCH' | 'STANDARD' {
  if (
    task.is_serial_managed ||
    isItemSerialManaged({
      material_code: task.material_code,
      is_serial_managed: task.is_serial_managed,
    })
  ) {
    return 'SERIAL';
  }
  if (task.is_batch_managed || Boolean(task.batch_code && task.batch_code.trim())) {
    return 'BATCH';
  }
  return 'STANDARD';
}

export function parseScannedSerial(value: string): string {
  return parseScannedQrText(value, 'SERIAL');
}

export function parseScannedBin(value: string): string {
  const preferred = parseScannedQrText(value, 'BIN');
  if (preferred) {
    return preferred;
  }
  // Last resort: first line that is not a serial/material label header.
  const firstUsefulLine = value
    .split(/[\n\r]+/)
    .map(line => line.trim())
    .find(
      line =>
        line &&
        !/^(SERIAL|MATERIAL|BATCH|SR\s*NO|GR\s*NO)/i.test(line) &&
        !/^SN[-_]/i.test(line),
    );
  return (firstUsefulLine || value).trim().toUpperCase();
}

export function parseScannedBatchOrMaterial(value: string): string {
  const preferred = parseScannedQrText(value, 'MATERIAL');
  if (preferred) {
    return preferred;
  }
  return parseScannedQrText(value, 'BATCH');
}

export function summarizePutawayDocumentStatus(
  tasks: PutawayTaskItem[],
): string {
  if (tasks.length === 0) {
    return 'OPEN';
  }

  const allClosed = tasks.every(task => {
    const normalizedStatus = task.status.trim().toUpperCase();
    return (
      ['CONFIRMED', 'COMPLETED', 'CLOSED'].includes(normalizedStatus) ||
      getPutawayRemainingQuantity(task) <= 0
    );
  });
  if (allClosed) {
    return 'CLOSED';
  }

  const anyInProgress = tasks.some(task => {
    const normalizedStatus = task.status.trim().toUpperCase();
    return (
      normalizedStatus === 'IN_PROGRESS' ||
      parseQuantityValue(task.confirmed_qty) > 0 ||
      (task.valid_bin_scan_count ?? 0) > 0 ||
      (task.valid_material_scan_count ?? 0) > 0 ||
      (task.valid_serial_scan_count ?? 0) > 0
    );
  });

  return anyInProgress ? 'IN_PROGRESS' : 'OPEN';
}

export function buildPutawaySummaries(
  tasks: PutawayTaskItem[],
): PutawayDocumentSummary[] {
  const grouped = new Map<string, PutawayDocumentSummary>();

  tasks.forEach(task => {
    const key = getPutawayDocumentKey(task);
    const existing = grouped.get(key);
    const remainingQty = getPutawayRemainingQuantity(task);

    if (!existing) {
      grouped.set(key, {
        key,
        documentId: task.document_id ?? null,
        documentNo: task.document_no ?? task.task_no,
        postingDate: null,
        plantCode: task.plant_code ?? '',
        warehouseCode: task.warehouse_code ?? '',
        supplierCode: String(task.supplier_code ?? '').trim(),
        supplierName: String(task.supplier_name ?? '').trim(),
        totalLines: 1,
        totalItems:
          typeof task.total_items === 'number' && task.total_items > 0
            ? task.total_items
            : 1,
        pendingQuantity: remainingQty,
        pendingQuantityUom: task.uom ?? null,
        pendingQuantityDisplay: formatLabelQuantity(
          remainingQty,
          task.uom ?? '',
        ),
        status: task.status,
        tasks: [task],
      });
      return;
    }

    existing.totalLines += 1;
    if (
      typeof task.total_items === 'number' &&
      task.total_items > existing.totalItems
    ) {
      existing.totalItems = task.total_items;
    } else if (existing.totalLines > existing.totalItems) {
      existing.totalItems = existing.totalLines;
    }
    if (!existing.supplierCode && task.supplier_code) {
      existing.supplierCode = String(task.supplier_code).trim();
    }
    if (!existing.supplierName && task.supplier_name) {
      existing.supplierName = String(task.supplier_name).trim();
    }
    existing.pendingQuantity += remainingQty;
    existing.tasks.push(task);

    if (existing.pendingQuantityUom !== task.uom) {
      existing.pendingQuantityUom = null;
    }

    existing.pendingQuantityDisplay = formatLabelQuantity(
      existing.pendingQuantity,
      existing.pendingQuantityUom ?? '',
    );
  });

  return Array.from(grouped.values())
    .map(summary => ({
      ...summary,
      status: summarizePutawayDocumentStatus(summary.tasks),
      tasks: [...summary.tasks].sort(
        (left, right) => (left.line_no ?? 0) - (right.line_no ?? 0),
      ),
    }))
    .filter(summary => summary.pendingQuantity > 0)
    .sort((left, right) => left.documentNo.localeCompare(right.documentNo));
}

export function matchesPutawaySearch(
  summary: PutawayDocumentSummary,
  query: string,
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  return [
    summary.documentNo,
    summary.supplierCode,
    summary.supplierName,
    summary.plantCode,
    summary.warehouseCode,
    summary.status,
    ...summary.tasks.map(task => task.material_code ?? ''),
    ...summary.tasks.map(task => task.material_name ?? ''),
    ...summary.tasks.map(task => task.batch_code ?? ''),
    ...summary.tasks.map(task => task.su_no ?? ''),
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalized);
}

export function formatPutawayDate(value?: string | null): string {
  return formatLabelDate(value);
}
