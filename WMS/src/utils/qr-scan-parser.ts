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

  const serialMatch =
    trimmed.match(/SERIAL\s*NO\.?\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/SERIAL\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/SR\s*NO\.?\s*:\s*([^\s\n\r|]+)/i);

  const matMatch =
    trimmed.match(/MATERIAL\s*CODE\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/MATERIAL\s*:\s*([^\s\n\r|]+)/i);

  const binMatch =
    trimmed.match(/BIN\s*CODE\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/BIN\s*:\s*([^\s\n\r|]+)/i);

  const slocMatch =
    trimmed.match(/STORAGE\s*LOCATION\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/SLOC\s*:\s*([^\s\n\r|]+)/i);

  const rackMatch = trimmed.match(/RACK\s*:\s*([^\s\n\r|]+)/i);
  const labelMatch = trimmed.match(/LABEL\s*:\s*([^\s\n\r|]+)/i);
  const batchMatch =
    trimmed.match(/BATCH\s*NO\.?\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/BATCH\s*:\s*([^\s\n\r|]+)/i);
  const grMatch =
    trimmed.match(/GR\s*NO\.?\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/GR\s*DOCUMENT\s*:\s*([^\s\n\r|]+)/i);

  if (preferredTargetType === 'SERIAL' && serialMatch?.[1]) {
    return serialMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === 'MATERIAL' && matMatch?.[1]) {
    return matMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === 'BATCH' && batchMatch?.[1]) {
    return batchMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === 'BIN' && binMatch?.[1]) {
    return binMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === 'SLOC' && slocMatch?.[1]) {
    return slocMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === 'RACK' && rackMatch?.[1]) {
    return rackMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === 'LABEL' && labelMatch?.[1]) {
    return labelMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === 'GR' && grMatch?.[1]) {
    return grMatch[1].trim().toUpperCase();
  }

  // Preferred material scan: if QR is a serial label, still fall back to material code.
  if (preferredTargetType === 'MATERIAL') {
    if (matMatch?.[1]) {
      return matMatch[1].trim().toUpperCase();
    }
    if (batchMatch?.[1]) {
      return batchMatch[1].trim().toUpperCase();
    }
  }

  if (serialMatch?.[1]) {
    return serialMatch[1].trim().toUpperCase();
  }
  if (matMatch?.[1]) {
    return matMatch[1].trim().toUpperCase();
  }
  if (binMatch?.[1]) {
    return binMatch[1].trim().toUpperCase();
  }
  if (slocMatch?.[1]) {
    return slocMatch[1].trim().toUpperCase();
  }
  if (rackMatch?.[1]) {
    return rackMatch[1].trim().toUpperCase();
  }
  if (labelMatch?.[1]) {
    return labelMatch[1].trim().toUpperCase();
  }
  if (batchMatch?.[1]) {
    return batchMatch[1].trim().toUpperCase();
  }
  if (grMatch?.[1]) {
    return grMatch[1].trim().toUpperCase();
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

  // Plain code / SN token fallback
  const snToken = trimmed.match(/\b(SN-[A-Za-z0-9_-]+)\b/i);
  if (preferredTargetType === 'SERIAL' && snToken?.[1]) {
    return snToken[1].toUpperCase();
  }

  return trimmed.toUpperCase();
}
