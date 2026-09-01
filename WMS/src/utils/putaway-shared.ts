import {formatLabelDate, formatLabelQuantity, isItemSerialManaged} from './label-print';
import type {WarehouseLabelItem} from './label-print';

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
  const trimmed = value.trim();
  if (!trimmed) return '';

  // 1. Check if contains SERIAL NO: ... in rich QR
  const serialMatch =
    trimmed.match(/SERIAL\s*NO\.?\s*:\s*([^\n\r|]+)/i) ||
    trimmed.match(/SERIAL\s*:\s*([^\n\r|]+)/i) ||
    trimmed.match(/SR\s*NO\.?\s*:\s*([^\n\r|]+)/i);
  if (serialMatch && serialMatch[1]) {
    return serialMatch[1].trim();
  }

  // 2. Check if text contains a standalone SN-xxxxxx anywhere
  const snRegex = /\b(SN-[A-Za-z0-9_-]+)\b/i;
  const snMatch = trimmed.match(snRegex);
  if (snMatch && snMatch[1]) {
    return snMatch[1].trim();
  }

  // 3. Check pipe syntax MAT-SER-01|SN-000237 or SER|SN-000237
  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map(p => p.trim());
    if (parts[0].toUpperCase() === 'SER' && parts[1]) {
      return parts[1];
    }
    const snPart = parts.find(p => p.toUpperCase().startsWith('SN-'));
    if (snPart) return snPart;
    if (parts.length === 2 && parts[1]) return parts[1];
  }

  return trimmed;
}

export function parseScannedBin(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';

  // 1. Check if contains BIN: ... or BIN CODE: ... (e.g. "BIN: BIN-COLD-01-B01 Name: ...")
  const binLabelMatch =
    trimmed.match(/BIN\s*CODE\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/BIN\s*:\s*([^\s\n\r|]+)/i);
  if (binLabelMatch && binLabelMatch[1]) {
    return binLabelMatch[1].trim().toUpperCase();
  }

  // 2. Check if text contains a standalone BIN-xxxxxx code
  const binRegex = /\b(BIN-[A-Za-z0-9_-]+)\b/i;
  const binMatch = trimmed.match(binRegex);
  if (binMatch && binMatch[1]) {
    return binMatch[1].trim().toUpperCase();
  }

  // 3. Handle pipe syntax BIN|BIN-A1-01
  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map(p => p.trim());
    if (parts[0].toUpperCase() === 'BIN' && parts[1]) {
      return parts[1].toUpperCase();
    }
    const partWithBin = parts.find(p => p.toUpperCase().startsWith('BIN-'));
    if (partWithBin) return partWithBin.toUpperCase();
  }

  // 4. If space separated text, extract first word if starts with BIN
  const firstWord = trimmed.split(/\s+/)[0];
  if (firstWord && firstWord.toUpperCase().startsWith('BIN')) {
    return firstWord.toUpperCase();
  }

  return trimmed.toUpperCase();
}

export function parseScannedBatchOrMaterial(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';

  // 1. Check MATERIAL CODE: ... in rich QR
  const matMatch =
    trimmed.match(/MATERIAL\s*CODE\s*:\s*([^\n\r|]+)/i) ||
    trimmed.match(/MATERIAL\s*:\s*([^\n\r|]+)/i);
  if (matMatch && matMatch[1]) {
    const rawMat = matMatch[1].trim();
    // If text continues on same line with spaces (e.g. "MAT-01 Description: ..."), take first token
    return rawMat.split(/\s+/)[0] || rawMat;
  }

  // 2. Check BATCH: ... or BATCH NO: ... in rich QR
  const batchMatch =
    trimmed.match(/BATCH\s*NO\.?\s*:\s*([^\n\r|]+)/i) ||
    trimmed.match(/BATCH\s*:\s*([^\n\r|]+)/i);
  if (batchMatch && batchMatch[1]) {
    const rawBatch = batchMatch[1].trim();
    return rawBatch.split(/\s+/)[0] || rawBatch;
  }

  // 3. Pipe syntax
  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map(p => p.trim());
    if (['MAT', 'BAT', 'BATCH'].includes(parts[0].toUpperCase()) && parts[1]) {
      return parts[1];
    }
    return parts[0];
  }

  return trimmed;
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

export function filterPutawayTasksWithPrintedLabels(
  tasks: PutawayTaskItem[],
  labels: WarehouseLabelItem[],
): PutawayTaskItem[] {
  const printedItemIds = new Set(
    labels
      .filter(
        label =>
          label.status.trim().toUpperCase() === 'ACTIVE' &&
          label.document_item_id,
      )
      .map(label => label.document_item_id as string),
  );

  return tasks.filter(
    task =>
      (task.task_type ?? 'PUTAWAY') === 'PUTAWAY' &&
      Boolean(task.document_item_id) &&
      printedItemIds.has(task.document_item_id as string) &&
      getPutawayRemainingQuantity(task) > 0 &&
      ['OPEN', 'IN_PROGRESS'].includes(task.status.trim().toUpperCase()),
  );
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
        supplierCode: '',
        supplierName: '',
        totalLines: 1,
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
