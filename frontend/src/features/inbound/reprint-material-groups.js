export function labelSerialNo(label) {
  return String(label?.serial_number || label?.serial_no || label?.serialNumber ||
    label?.qr_payload?.serial_no || label?.qr_payload?.serial_number || "").trim();
}

// Keep receipt and warehouse boundaries: identical material codes can have different stock labels.
export function reprintMaterialKey(label) {
  return JSON.stringify([label.warehouse_code || "", label.document_id || label.document_no || "", label.material_code || ""]);
}

export function groupReprintMaterials(labels) {
  const groups = new Map();
  for (const label of labels) {
    const key = reprintMaterialKey(label);
    if (!groups.has(key)) groups.set(key, { ...label, groupKey: key, labels: [] });
    groups.get(key).labels.push(label);
  }
  return [...groups.values()];
}

export function reprintReceiptKey(label) {
  return JSON.stringify([label.warehouse_code || "", label.document_id || label.document_no || ""]);
}

export function groupReprintReceipts(labels) {
  const groups = new Map();
  for (const label of labels) {
    const key = reprintReceiptKey(label);
    if (!groups.has(key)) groups.set(key, { ...label, groupKey: key, labels: [] });
    groups.get(key).labels.push(label);
  }
  return [...groups.values()];
}
