export function inspectionExportRows(groups) {
  return groups.flatMap(group => group.items.map(item => [
    item.inspection_no || group.inspection_no || "",
    group.document_no,
    group.po_no,
    item.material_code,
    item.material_name || "",
    group.supplier_name,
    Number(item.received_qty || 0),
    item.status === "PENDING" ? "" : Number(item.accepted_qty || 0),
    item.status === "PENDING" ? "" : Number(item.rejected_qty || 0),
    item.uom || "",
    item.supplier_return_document_no || "",
    item.status,
  ])).map((row, index) => [index + 1, ...row]);
}
