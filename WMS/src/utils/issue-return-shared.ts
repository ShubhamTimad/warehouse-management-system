import type {InventoryQuant} from '../api/binTransferService';
import type {
  IssueStockCandidate,
  MasterLineItem,
  WarehouseDocument,
  WarehouseOrder,
  WarehouseReservation,
  WarehouseTask,
} from '../types/warehouse-masters';
import {extractBinCode} from './warehouse-qr';
import {parseScannedQrText} from './qr-scan-parser';

export function parseQuantity(
  value: string | number | null | undefined,
): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatApiError(error: any, fallback: string): string {
  const detail = error?.response?.data?.detail;

  if (Array.isArray(detail)) {
    return detail
      .map((item: any) =>
        typeof item === 'string'
          ? item
          : item?.msg || JSON.stringify(item),
      )
      .join('\n');
  }

  return detail || fallback;
}

export function isOpenDocumentStatus(status: string): boolean {
  return ['OPEN', 'IN_PROGRESS'].includes(status.toUpperCase());
}

export function lineOpenQuantity(item: MasterLineItem): number {
  return Math.max(0, parseQuantity(item.open_quantity));
}

export function returnableQuantity(item: MasterLineItem): number {
  const net =
    item.net_issued_quantity != null
      ? parseQuantity(item.net_issued_quantity)
      : parseQuantity(item.issued_quantity) - parseQuantity(item.returned_quantity);
  return Math.max(0, net);
}

function pickLineField(line: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    const value = line[key];
    if (value != null && value !== '') {
      return value;
    }
  }
  return undefined;
}

/** Normalize API line shapes so material/qty always render on mobile. */
export function normalizeMasterLine(raw: unknown): MasterLineItem | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const line = raw as Record<string, unknown>;
  const nestedMaterial =
    line.material && typeof line.material === 'object'
      ? (line.material as Record<string, unknown>)
      : null;

  const materialCode = String(
    pickLineField(line, ['material_code', 'materialCode']) ??
      pickLineField(nestedMaterial || {}, ['material_code', 'materialCode', 'code']) ??
      '',
  ).trim();

  const materialName = String(
    pickLineField(line, ['material_name', 'materialName', 'material_description']) ??
      pickLineField(nestedMaterial || {}, [
        'material_name',
        'materialName',
        'material_description',
        'name',
      ]) ??
      '',
  ).trim();

  const id = String(pickLineField(line, ['id', 'item_id', 'line_id']) ?? '');
  if (!id && !materialCode) {
    return null;
  }

  return {
    id: id || `${materialCode}-${String(line.line_no ?? '')}`,
    line_no: Number(pickLineField(line, ['line_no', 'lineNo', 'line']) ?? 0),
    material_code: materialCode,
    material_name: materialName,
    quantity: (pickLineField(line, ['quantity', 'ordered_quantity', 'orderedQuantity']) ??
      0) as string | number,
    issued_quantity: (pickLineField(line, [
      'issued_quantity',
      'issuedQuantity',
      'gross_issued_quantity',
      'issued_qty',
    ]) ?? 0) as string | number,
    returned_quantity: (pickLineField(line, [
      'returned_quantity',
      'returnedQuantity',
      'returned_qty',
    ]) ?? 0) as string | number,
    open_quantity: (pickLineField(line, ['open_quantity', 'openQuantity']) ??
      0) as string | number,
    net_issued_quantity: pickLineField(line, [
      'net_issued_quantity',
      'netIssuedQuantity',
    ]) as string | number | undefined,
    uom: String(pickLineField(line, ['uom', 'base_uom']) ?? ''),
    is_serial_managed: Boolean(
      line.is_serial_managed ?? line.isSerialManaged ?? false,
    ),
    tracking_type: line.tracking_type
      ? String(line.tracking_type)
      : undefined,
  };
}

export function masterLines(
  source: {items?: MasterLineItem[] | null} | null | undefined,
): MasterLineItem[] {
  if (!Array.isArray(source?.items)) {
    return [];
  }
  return source!
    .items!.map(normalizeMasterLine)
    .filter((line): line is MasterLineItem => Boolean(line));
}

export function formatQtyWithUom(
  value: string | number | null | undefined,
  uom?: string | null,
): string {
  const qty = parseQuantity(value);
  const unit = String(uom || '').trim();
  return unit ? `${qty} ${unit}` : String(qty);
}

/** Return-screen status: RETURN / RETURNED after putaway return posts. */
export function returnSourceStatus(source: {
  status?: string | null;
  items?: MasterLineItem[] | null;
} | null | undefined): string {
  const items = masterLines(source);
  let returned = 0;
  let netIssued = 0;

  for (const item of items) {
    returned += parseQuantity(item.returned_quantity);
    netIssued += returnableQuantity(item);
  }

  if (returned > 0 && netIssued <= 0) {
    return 'RETURNED';
  }
  if (returned > 0) {
    return 'RETURN';
  }

  const base = String(source?.status || 'OPEN').toUpperCase();
  return base === 'PARTIAL' ? 'OPEN' : base;
}

export function taskRemainingQuantity(task: WarehouseTask): number {
  return Math.max(
    0,
    parseQuantity(task.planned_qty) - parseQuantity(task.confirmed_qty),
  );
}

export function findOpenIssueDocumentForOrder(
  order: WarehouseOrder,
  documents: WarehouseDocument[],
): WarehouseDocument | null {
  return (
    documents.find(
      document =>
        isOpenDocumentStatus(document.status) &&
        (document.external_reference_no === order.order_number ||
          document.meta_json?.warehouse_order_id === order.id),
    ) ?? null
  );
}

export function findOpenIssueDocumentForReservation(
  reservation: WarehouseReservation,
  documents: WarehouseDocument[],
): WarehouseDocument | null {
  return (
    documents.find(
      document =>
        isOpenDocumentStatus(document.status) &&
        (document.external_reference_no ===
          reservation.reservation_number ||
          document.meta_json?.warehouse_reservation_id ===
            reservation.id),
    ) ?? null
  );
}

export function findOpenTaskForLine(
  tasks: WarehouseTask[],
  item: MasterLineItem,
  documentId: string | null,
): WarehouseTask | null {
  if (!documentId) {
    return null;
  }

  return (
    tasks.find(
      task =>
        task.document_id === documentId &&
        task.task_type === 'PICK' &&
        task.line_no === item.line_no &&
        task.material_code === item.material_code &&
        isOpenDocumentStatus(task.status),
    ) ?? null
  );
}

export function matchMaterialScanToLine<T extends MasterLineItem>(
  scanValue: string,
  lines: T[],
): T | null {
  const normalized = scanValue.trim();
  if (!normalized || !lines.length) {
    return null;
  }

  const materialCode = parseScannedQrText(normalized, 'MATERIAL');
  if (!materialCode) {
    return null;
  }

  if (normalized.includes('|')) {
    const parts = normalized.split('|').map(part => part.trim());
    if (parts.length >= 4) {
      const pipeMaterial = (parts[1] || materialCode).toUpperCase();
      const matches = lines.filter(
        line => line.material_code.toUpperCase() === pipeMaterial,
      );
      if (matches[0]) {
        return matches[0];
      }
    }
  }

  const matches = lines.filter(
    line => line.material_code.toUpperCase() === materialCode,
  );
  return matches[0] ?? null;
}

export type IssueBinResolution = {
  binId: string;
  binCode: string;
  storageUnitId: string | null;
  suggestedQty: number;
  message: string;
};

export function resolveIssueBinFromScan(
  scanValue: string,
  selectedLine: MasterLineItem,
  candidates: IssueStockCandidate[],
  inventoryQuants: InventoryQuant[],
): IssueBinResolution | {error: string} {
  const binCode = extractBinCode(scanValue);
  if (!binCode) {
    return {error: 'Scan a valid source bin.'};
  }

  const lineCandidates = candidates.filter(
    candidate => candidate.material_code === selectedLine.material_code,
  );

  const candidate = lineCandidates.find(
    row => row.bin_code?.toUpperCase() === binCode,
  );
  if (candidate?.bin_id) {
    const remainingLine = lineOpenQuantity(selectedLine);
    const pickQty = Math.min(
      parseQuantity(candidate.remaining_qty),
      remainingLine,
      parseQuantity(candidate.available_qty),
    );
    return {
      binId: candidate.bin_id,
      binCode: candidate.bin_code ?? binCode,
      storageUnitId: candidate.storage_unit_id,
      suggestedQty: pickQty > 0 ? pickQty : remainingLine,
      message: `Bin ${binCode} selected from issue stock candidates.`,
    };
  }

  const quant = inventoryQuants.find(
    row =>
      row.bin_code?.toUpperCase() === binCode &&
      row.material_code === selectedLine.material_code &&
      parseQuantity(row.available_qty) > 0,
  );
  if (quant) {
    const remainingLine = lineOpenQuantity(selectedLine);
    const available = parseQuantity(quant.available_qty);
    return {
      binId: '',
      binCode: quant.bin_code ?? binCode,
      storageUnitId: null,
      suggestedQty: Math.min(remainingLine, available),
      message: `Bin ${binCode} matched warehouse stock for ${selectedLine.material_code}.`,
    };
  }

  return {
    error: `Bin ${binCode} not found for ${selectedLine.material_code}. Scan a bin with available stock.`,
  };
}
