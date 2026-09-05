import {parseScannedQrText} from './qr-scan-parser';

export type ParsedWarehouseScan = {
  raw: string;
  storageLocationCode?: string;
  binCode?: string;
  materialCode?: string;
  batchCode?: string;
  suNo?: string;
  quantity?: string;
  uom?: string;
};

function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

export function parseWarehouseScan(value: string): ParsedWarehouseScan {
  const raw = value.trim();
  if (!raw) {
    return {raw};
  }

  const materialCode = parseScannedQrText(raw, 'MATERIAL');
  const binCode = parseScannedQrText(raw, 'BIN');
  const storageLocationCode = parseScannedQrText(raw, 'SLOC');
  const batchCode = parseScannedQrText(raw, 'BATCH');

  const parts = raw.split('|').map(part => part.trim());
  const head = parts[0]?.toUpperCase() ?? '';

  if (head === 'SLOC' && parts[1]) {
    return {
      raw,
      storageLocationCode: normalizeCode(parts[1]),
    };
  }

  if (head === 'BIN' && parts[1]) {
    return {
      raw,
      binCode: normalizeCode(parts[1]),
    };
  }

  if (head === 'MAT' && parts[1]) {
    return {
      raw,
      materialCode: normalizeCode(parts[1]),
    };
  }

  if (head === 'SU' && parts[1]) {
    return {
      raw,
      suNo: normalizeCode(parts[1]),
    };
  }

  if (
    parts.length >= 4 &&
    !['BIN', 'SLOC', 'STYPE', 'MAT', 'GR', 'LBL', 'SU', 'BAT', 'SER'].includes(
      head,
    )
  ) {
    return {
      raw,
      materialCode: normalizeCode(parts[1]),
      quantity: parts[2],
      uom: parts[3] ? normalizeCode(parts[3]) : undefined,
      batchCode: parts[4] ? normalizeCode(parts[4]) : undefined,
      suNo: parts[5] ? normalizeCode(parts[5]) : undefined,
    };
  }

  return {
    raw,
    materialCode: materialCode || undefined,
    binCode: binCode && binCode !== materialCode ? binCode : undefined,
    storageLocationCode:
      storageLocationCode && storageLocationCode !== materialCode
        ? storageLocationCode
        : undefined,
    batchCode:
      batchCode && batchCode !== materialCode ? batchCode : undefined,
  };
}

export function extractStorageLocationCode(value: string): string {
  const parsed = parseWarehouseScan(value);
  return (
    parsed.storageLocationCode ??
    parseScannedQrText(value, 'SLOC') ??
    value.trim().toUpperCase()
  );
}

export function extractBinCode(value: string): string {
  const parsed = parseWarehouseScan(value);
  return (
    parsed.binCode ?? parseScannedQrText(value, 'BIN') ?? value.trim().toUpperCase()
  );
}
