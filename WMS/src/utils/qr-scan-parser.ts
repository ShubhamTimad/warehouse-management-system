/**
 * Extract clean entity codes from rich multi-line / formatted QR payloads.
 * Mirrors frontend/src/utils/qr-scan-parser.js
 */

export type QrPreferredTarget =
  | 'SERIAL'
  | 'MATERIAL'
  | 'BATCH'
  | 'BIN'
  | 'SLOC'
  | 'RACK'
  | 'LABEL'
  | 'GR'
  | null;

function extractLabeledValue(
  trimmed: string,
  patterns: RegExp[],
): string | null {
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      return match[1].trim().toUpperCase();
    }
  }
  return null;
}

function extractPipeValue(trimmed: string, heads: string[]): string | null {
  if (!trimmed.includes('|')) {
    return null;
  }
  const parts = trimmed.split('|').map(part => part.trim()).filter(Boolean);
  if (parts.length < 2) {
    return null;
  }
  const head = parts[0].toUpperCase();
  if (heads.includes(head)) {
    return parts[1].toUpperCase();
  }
  return null;
}

/** Bin-like token: PUN-RM-SL02-R01-B01 / BIN-RAW-01-A01 */
function extractBinLikeToken(trimmed: string): string | null {
  const token =
    trimmed.match(/\b([A-Z0-9]+(?:-[A-Z0-9]+){2,})\b/i) ||
    trimmed.match(/\b(BIN[-_][A-Z0-9_-]+)\b/i);
  if (!token?.[1]) {
    return null;
  }
  const value = token[1].toUpperCase();
  if (/^SN[-_]/i.test(value) || /^LBL[-_]/i.test(value) || /^GR[-_]/i.test(value)) {
    return null;
  }
  return value;
}

export function parseScannedQrText(
  raw: string | null | undefined,
  preferredTargetType: QrPreferredTarget = null,
): string {
  if (!raw || typeof raw !== 'string') {
    return '';
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }

  const serialMatch = extractLabeledValue(trimmed, [
    /SERIAL\s*NO\.?\s*:\s*([^\s\n\r|]+)/i,
    /SERIAL\s*:\s*([^\s\n\r|]+)/i,
    /SR\s*NO\.?\s*:\s*([^\s\n\r|]+)/i,
  ]);

  const matMatch = extractLabeledValue(trimmed, [
    /MATERIAL\s*CODE\s*:\s*([^\s\n\r|]+)/i,
    /MATERIAL\s*:\s*([^\s\n\r|]+)/i,
  ]);

  const binMatch =
    extractLabeledValue(trimmed, [
      /BIN\s*CODE\s*:\s*([^\s\n\r|]+)/i,
      /STORAGE\s*BIN\s*:\s*([^\s\n\r|]+)/i,
      /BIN\s*:\s*([^\s\n\r|]+)/i,
      /DEST(?:INATION)?\s*BIN\s*:\s*([^\s\n\r|]+)/i,
      /SOURCE\s*BIN\s*:\s*([^\s\n\r|]+)/i,
    ]) || extractPipeValue(trimmed, ['BIN']);

  const slocMatch =
    extractLabeledValue(trimmed, [
      /STORAGE\s*LOCATION\s*:\s*([^\s\n\r|]+)/i,
      /SLOC\s*:\s*([^\s\n\r|]+)/i,
    ]) || extractPipeValue(trimmed, ['SLOC']);

  const rackMatch = extractLabeledValue(trimmed, [/RACK\s*:\s*([^\s\n\r|]+)/i]);
  const labelMatch =
    extractLabeledValue(trimmed, [/LABEL\s*:\s*([^\s\n\r|]+)/i]) ||
    extractPipeValue(trimmed, ['LBL', 'LABEL']);
  const batchMatch =
    extractLabeledValue(trimmed, [
      /BATCH\s*NO\.?\s*:\s*([^\s\n\r|]+)/i,
      /BATCH\s*:\s*([^\s\n\r|]+)/i,
    ]) || extractPipeValue(trimmed, ['BAT', 'BATCH']);
  const grMatch = extractLabeledValue(trimmed, [
    /GR\s*NO\.?\s*:\s*([^\s\n\r|]+)/i,
    /GR\s*DOCUMENT\s*:\s*([^\s\n\r|]+)/i,
  ]);

  // When scanning bins, never return serial/material — that made bin lookup fail.
  if (preferredTargetType === 'BIN') {
    if (binMatch) {
      return binMatch;
    }
    const pipeBin = extractPipeValue(trimmed, ['BIN']);
    if (pipeBin) {
      return pipeBin;
    }
    const binLike = extractBinLikeToken(trimmed);
    if (binLike) {
      return binLike;
    }
    // Plain single-line bin barcode (not a serial label)
    if (!/[\n\r]/.test(trimmed) && !/^SN[-_]/i.test(trimmed)) {
      return trimmed.toUpperCase();
    }
    return '';
  }

  if (preferredTargetType === 'SERIAL' && serialMatch) {
    return serialMatch;
  }
  if (preferredTargetType === 'MATERIAL' && matMatch) {
    return matMatch;
  }
  if (preferredTargetType === 'BATCH' && batchMatch) {
    return batchMatch;
  }
  if (preferredTargetType === 'SLOC' && slocMatch) {
    return slocMatch;
  }
  if (preferredTargetType === 'RACK' && rackMatch) {
    return rackMatch;
  }
  if (preferredTargetType === 'LABEL' && labelMatch) {
    return labelMatch;
  }
  if (preferredTargetType === 'GR' && grMatch) {
    return grMatch;
  }

  if (preferredTargetType === 'MATERIAL') {
    if (matMatch) {
      return matMatch;
    }
    if (batchMatch) {
      return batchMatch;
    }
  }

  if (preferredTargetType === 'SERIAL') {
    const snToken = trimmed.match(/\b(SN-[A-Za-z0-9_-]+)\b/i);
    if (snToken?.[1]) {
      return snToken[1].toUpperCase();
    }
    const pipeSer = extractPipeValue(trimmed, ['SER', 'SN']);
    if (pipeSer) {
      return pipeSer;
    }
  }

  if (serialMatch) {
    return serialMatch;
  }
  if (matMatch) {
    return matMatch;
  }
  if (binMatch) {
    return binMatch;
  }
  if (slocMatch) {
    return slocMatch;
  }
  if (rackMatch) {
    return rackMatch;
  }
  if (labelMatch) {
    return labelMatch;
  }
  if (batchMatch) {
    return batchMatch;
  }
  if (grMatch) {
    return grMatch;
  }

  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map(part => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const head = parts[0].toUpperCase();
      if (
        head === 'BIN' ||
        head === 'SLOC' ||
        head === 'MAT' ||
        head === 'LBL' ||
        head === 'SER' ||
        head === 'BAT' ||
        head === 'BATCH'
      ) {
        return parts[1].toUpperCase();
      }
      if (preferredTargetType === 'SERIAL') {
        const snPart = parts.find(part => /^SN[-_A-Z0-9]+$/i.test(part));
        if (snPart) {
          return snPart.toUpperCase();
        }
        return parts[parts.length - 1].toUpperCase();
      }
      if (preferredTargetType === 'MATERIAL' && parts.length >= 2) {
        return parts[1].toUpperCase();
      }
      return parts[parts.length - 1].toUpperCase();
    }
  }

  return trimmed.toUpperCase();
}
