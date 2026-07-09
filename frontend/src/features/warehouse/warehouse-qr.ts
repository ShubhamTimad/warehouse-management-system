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

const LEGACY_PREFIXES = new Set([
  "BIN",
  "SLOC",
  "STYPE",
  "MAT",
  "GR",
  "LBL",
  "SU",
  "BAT",
  "SER",
]);

function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

export function parseWarehouseQr(value: string): ParsedWarehouseQr {
  const raw = value.trim();
  if (!raw) {
    return { raw };
  }

  const parts = raw.split("|").map((part) => part.trim());
  const head = parts[0]?.toUpperCase() ?? "";

  if (head === "BIN" && parts[1]) {
    return { raw, binCode: normalizeCode(parts[1]) };
  }

  if (head === "MAT" && parts[1]) {
    return { raw, materialCode: normalizeCode(parts[1]) };
  }

  if (head === "SU" && parts[1]) {
    return { raw, suNo: normalizeCode(parts[1]) };
  }

  if (head === "BAT" && parts[2]) {
    return {
      raw,
      materialCode: normalizeCode(parts[1]),
      batchCode: normalizeCode(parts[2]),
    };
  }

  if (parts.length >= 2 && !LEGACY_PREFIXES.has(head)) {
    return {
      raw,
      documentNo: parts[0] || undefined,
      materialCode: parts[1] ? normalizeCode(parts[1]) : undefined,
      quantity: parts[2] || undefined,
      uom: parts[3] ? normalizeCode(parts[3]) : undefined,
      batchCode: parts[4] ? normalizeCode(parts[4]) : undefined,
      suNo: parts[5] ? normalizeCode(parts[5]) : undefined,
    };
  }

  const normalized = normalizeCode(raw);
  return {
    raw,
    binCode: normalized,
    materialCode: normalized,
    suNo: normalized,
    batchCode: normalized,
  };
}

export function extractScannedBinCode(value: string): string {
  const parsed = parseWarehouseQr(value);
  return (parsed.binCode ?? parsed.raw).trim().toUpperCase();
}
