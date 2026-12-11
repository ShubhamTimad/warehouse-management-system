/**
 * Chicago-ish title case for UI labels/headings.
 * Small words stay lowercase unless first/last; known acronyms keep preferred casing.
 * Known plural UI nouns are singularized (Documents → Document).
 */
const SMALL_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "for",
  "nor",
  "on",
  "at",
  "to",
  "from",
  "by",
  "of",
  "in",
  "with",
  "as",
  "via",
  "per",
])

const ACRONYMS: Record<string, string> = {
  smtp: "SMTP",
  oidc: "OIDC",
  mfa: "MFA",
  sso: "SSO",
  qr: "QR",
  rfid: "RFID",
  id: "ID",
  uri: "URI",
  url: "URL",
  api: "API",
  grn: "GRN",
  qa: "QA",
  pm: "PM",
  cc: "CC",
  pc: "PC",
  html: "HTML",
  json: "JSON",
  csv: "CSV",
  pdf: "PDF",
  otp: "OTP",
  capex: "CapEx",
  att: "ATT",
  phy: "Phy",
  no: "No",
  nos: "Nos",
  px: "px",
}

/** Explicit plural → singular for UI labels only (avoid heuristic mangling of Always/Status/etc.). */
const PLURAL_TO_SINGULAR: Record<string, string> = {
  actions: "action",
  alerts: "alert",
  approvals: "approval",
  approvers: "approver",
  assets: "asset",
  assignees: "assignee",
  attachments: "attachment",
  batches: "batch",
  bins: "bin",
  categories: "category",
  changes: "change",
  charts: "chart",
  codes: "code",
  columns: "column",
  comments: "comment",
  counts: "count",
  dates: "date",
  days: "day",
  departments: "department",
  details: "detail",
  devices: "device",
  documents: "document",
  drafts: "draft",
  emails: "email",
  events: "event",
  fields: "field",
  files: "file",
  filters: "filter",
  forms: "form",
  groups: "group",
  histories: "history",
  hours: "hour",
  images: "image",
  inspections: "inspection",
  issues: "issue",
  items: "item",
  labels: "label",
  lines: "line",
  locations: "location",
  logs: "log",
  masters: "master",
  materials: "material",
  metrics: "metric",
  minutes: "minute",
  names: "name",
  notes: "note",
  notifications: "notification",
  numbers: "number",
  operations: "operation",
  options: "option",
  orders: "order",
  permissions: "permission",
  plants: "plant",
  printers: "printer",
  quantities: "quantity",
  quants: "quant",
  racks: "rack",
  reasons: "reason",
  receipts: "receipt",
  records: "record",
  reports: "report",
  reservations: "reservation",
  returns: "return",
  roles: "role",
  rows: "row",
  rules: "rule",
  scans: "scan",
  seconds: "second",
  serials: "serial",
  sessions: "session",
  settings: "setting",
  siblings: "sibling",
  statuses: "status",
  steps: "step",
  suppliers: "supplier",
  tabs: "tab",
  tasks: "task",
  templates: "template",
  tokens: "token",
  transfers: "transfer",
  types: "type",
  units: "unit",
  updates: "update",
  users: "user",
  values: "value",
  warehouses: "warehouse",
  years: "year",
}

function singularizeCore(lower: string): string {
  return PLURAL_TO_SINGULAR[lower] ?? lower
}

function titleWord(raw: string, index: number, last: number): string {
  // Parenthetical tokens: "(days)" → "(Day)"
  if (raw.length >= 2 && raw.startsWith("(") && raw.endsWith(")")) {
    return `(${titleWord(raw.slice(1, -1), index, last)})`
  }
  // Leading open paren on a word that continues past the space: "(saved" / "(max"
  const open = /^\(+/.exec(raw)?.[0]
  if (open) return open + titleWord(raw.slice(open.length), index, last)
  // Identifiers/codes ("row.totalQty", "snake_case", "e.g.") are not prose.
  if (/[_./\\:@][A-Za-z0-9]/.test(raw)) return raw
  // Preserve trailing punctuation: "No." / "ID:" / "Name *"
  const m = /^([A-Za-z0-9]+)(.*)$/.exec(raw)
  if (!m) return raw
  const core = m[1]
  const rest = m[2]
  // Codes and acronyms typed in caps ("PO", "WMS", "EP1011", "SLoc") keep their casing.
  if (core.toUpperCase() === core && /[A-Z]{2,}/.test(core)) return raw
  if (/[A-Z]/.test(core.slice(1))) return raw
  const lower = core.toLowerCase()
  if (ACRONYMS[lower]) return ACRONYMS[lower] + rest

  const singularLower = singularizeCore(lower)
  if (SMALL_WORDS.has(singularLower) && index !== 0 && index !== last) {
    return singularLower + rest
  }
  return singularLower.charAt(0).toUpperCase() + singularLower.slice(1) + rest
}

/** Title-case a label/heading and singularize known plural UI nouns. */
export function toTitleCase(input: string): string {
  const s = String(input ?? "")
  if (!s.trim()) return s
  const parts = s.split(/(\s+)/)
  const wordIndexes: number[] = []
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].trim()) wordIndexes.push(i)
  }
  const lastWord = wordIndexes.length - 1
  let wordOrdinal = 0
  return parts
    .map((part) => {
      if (!part.trim()) return part
      const out = part
        .split("-")
        .map((piece, hi, arr) => {
          const isOuterFirst = wordOrdinal === 0 && hi === 0
          const isOuterLast = wordOrdinal === lastWord && hi === arr.length - 1
          const fakeIndex = isOuterFirst ? 0 : isOuterLast ? 0 : 1
          const fakeLast = isOuterFirst || isOuterLast ? 0 : 2
          return titleWord(piece, fakeIndex, fakeLast)
        })
        .join("-")
      wordOrdinal += 1
      return out
    })
    .join("")
}
