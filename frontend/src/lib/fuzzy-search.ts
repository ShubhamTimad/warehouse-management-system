/**
 * Predictable, zero-dependency search matcher for WMS tables, filters, and lists.
 * Supports:
 * - Case-insensitive exact substring matching
 * - Multi-token queries in any order ("hyd pump" -> "HYD-SER-003 Centrifugal Pump")
 * - Separator-insensitive substring matching ("hyd003" -> "HYD-003")
 *
 * Deliberately avoids Levenshtein / character-subsequence matching so codes like
 * "HYD-BAT-001" never false-match "HYD-BAT-002" or "HYD-BAT-005".
 */

function stripSeparators(value: string): string {
  return value.replace(/[-_/\s.,;:()]+/g, "")
}

function matchesToken(token: string, haystack: string, compactHaystack: string): boolean {
  if (!token) return true
  if (haystack.includes(token)) return true

  const compactToken = stripSeparators(token)
  if (!compactToken) return true
  return compactHaystack.includes(compactToken)
}

export function fuzzyMatch(haystack: unknown, query: unknown): boolean {
  const q = String(query ?? "").trim().toLowerCase()
  if (!q) return true

  const text = String(haystack ?? "").replace(/\s+/g, " ").trim().toLowerCase()
  if (!text) return false
  if (text.includes(q)) return true

  const tokens = q.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true

  const compactText = stripSeparators(text)
  return tokens.every((tok) => matchesToken(tok, text, compactText))
}

export function fuzzyMatchFields(fields: unknown[], query: unknown): boolean {
  const q = String(query ?? "").trim()
  if (!q) return true
  const combined = fields
    .filter((v) => v !== null && v !== undefined && String(v).trim() !== "")
    .join(" ")
  return fuzzyMatch(combined, q)
}
