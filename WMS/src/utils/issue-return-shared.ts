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
  return Math.max(
    0,
    parseQuantity(item.issued_quantity) -
      parseQuantity(item.returned_quantity),
  );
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
