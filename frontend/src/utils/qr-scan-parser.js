/**
 * Utility to extract clean entity codes (e.g., Serial No, Material Code, Bin Code)
 * from rich multi-line or formatted QR code payloads.
 */
export function parseScannedQrText(raw, preferredTargetType = null) {
  if (!raw || typeof raw !== "string") return "";

  const trimmed = raw.trim();
  if (!trimmed) return "";

  // 1. Regex search for key fields
  const serialMatch =
    trimmed.match(/SERIAL\s*NO?\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/SERIAL\s*:\s*([^\s\n\r|]+)/i);

  const matMatch =
    trimmed.match(/MATERIAL\s*CODE\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/MATERIAL\s*:\s*([^\s\n\r|]+)/i);

  const binMatch = trimmed.match(/BIN\s*:\s*([^\s\n\r|]+)/i);
  const slocMatch =
    trimmed.match(/STORAGE\s*LOCATION\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/SLOC\s*:\s*([^\s\n\r|]+)/i);
  const rackMatch = trimmed.match(/RACK\s*:\s*([^\s\n\r|]+)/i);
  const labelMatch = trimmed.match(/LABEL\s*:\s*([^\s\n\r|]+)/i);
  const batchMatch = trimmed.match(/BATCH\s*:\s*([^\s\n\r|]+)/i);
  const grMatch =
    trimmed.match(/GR\s*NO?\s*:\s*([^\s\n\r|]+)/i) ||
    trimmed.match(/GR\s*DOCUMENT\s*:\s*([^\s\n\r|]+)/i);

  // If a specific target type is requested
  if (preferredTargetType === "SERIAL") {
    if (serialMatch?.[1]) return serialMatch[1].trim().toUpperCase();
    // Do not fall back to MATERIAL / BIN when the operator is scanning an SR.
    if (trimmed.includes("|")) {
      const parts = trimmed.split("|").map((p) => p.trim());
      const head = parts[0]?.toUpperCase();
      if (head === "SER" || head === "SN" || head === "SERIAL") {
        return (parts[1] || "").toUpperCase();
      }
      // MAT|CODE|SN-xxx → last part is often the serial
      if (head === "MAT" && parts.length >= 3) {
        return parts[parts.length - 1].toUpperCase();
      }
    }
    // Plain serial barcode (e.g. SN-000051) — only if it is not clearly another entity key
    if (!matMatch && !binMatch && !slocMatch && !labelMatch && !batchMatch && !grMatch) {
      return trimmed.toUpperCase();
    }
    return "";
  }
  if (preferredTargetType === "MATERIAL" && matMatch?.[1]) {
    return matMatch[1].trim().toUpperCase();
  }
  if (preferredTargetType === "BIN" && binMatch?.[1]) {
    return binMatch[1].trim().toUpperCase();
  }

  // Priority order for general extraction
  if (serialMatch?.[1]) return serialMatch[1].trim().toUpperCase();
  if (matMatch?.[1]) return matMatch[1].trim().toUpperCase();
  if (binMatch?.[1]) return binMatch[1].trim().toUpperCase();
  if (slocMatch?.[1]) return slocMatch[1].trim().toUpperCase();
  if (rackMatch?.[1]) return rackMatch[1].trim().toUpperCase();
  if (labelMatch?.[1]) return labelMatch[1].trim().toUpperCase();
  if (batchMatch?.[1]) return batchMatch[1].trim().toUpperCase();
  if (grMatch?.[1]) return grMatch[1].trim().toUpperCase();

  // 2. Handle pipe-separated payloads (e.g. BIN|BIN-01, MAT|MAT-01, MAT-01|SN-01)
  if (trimmed.includes("|")) {
    const parts = trimmed.split("|").map((p) => p.trim());
    if (parts.length >= 2) {
      const head = parts[0].toUpperCase();
      if (head === "BIN" || head === "SLOC" || head === "MAT" || head === "LBL" || head === "SER" || head === "BAT") {
        return parts[1].toUpperCase();
      }
      return parts[parts.length - 1].toUpperCase();
    }
  }

  return trimmed.toUpperCase();
}
