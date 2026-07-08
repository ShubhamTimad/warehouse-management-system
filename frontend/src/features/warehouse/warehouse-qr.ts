export interface ParsedWarehouseQr {
  raw: string;
  documentNo?: string;
  materialCode?: string;
  quantity?: string;
  uom?: string;
  batchCode?: string;
  suNo?: string;
  binCode?: string;
}

export function parseWarehouseQr(value: string): ParsedWarehouseQr {
  const raw = value.trim();
  const parts = raw.split("|").map((part) => part.trim());

  if (parts.length >= 2) {
    return {
      raw,
      documentNo: parts[0] || undefined,
      materialCode: parts[1]?.toUpperCase() || undefined,
      quantity: parts[2] || undefined,
      uom: parts[3]?.toUpperCase() || undefined,
      batchCode: parts[4]?.toUpperCase() || undefined,
      suNo: parts[5]?.toUpperCase() || undefined,
    };
  }

  return {
    raw,
    binCode: raw.toUpperCase(),
    materialCode: raw.toUpperCase(),
    suNo: raw.toUpperCase(),
    batchCode: raw.toUpperCase(),
  };
}

export function extractScannedBinCode(value: string): string {
  const parsed = parseWarehouseQr(value);
  return (parsed.binCode ?? parsed.raw).trim().toUpperCase();
}
