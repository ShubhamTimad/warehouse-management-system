/** Build separate quantity lines, keeping entered allocations and avoiding duplicates. */
export function addSelectedTransferMaterials(items, stockRows, bins, materials) {
  const existing = items.filter(item => item.material_code || item.source_bin_code || item.quantity);
  const keys = new Set(existing.map(item => `${item.source_bin_code}|${item.material_code}|${item.uom}`));
  const additions = [];
  for (const row of stockRows) {
    const key = `${row.bin_code}|${row.material_code}|${row.uom}`;
    if (bins.includes(row.bin_code) && materials.includes(row.material_code) && !keys.has(key)) {
      keys.add(key);
      additions.push({ source_bin_code: row.bin_code, material_code: row.material_code, uom: row.uom, quantity: "", destination_bin_code: "" });
    }
  }
  if (existing.length + additions.length > 200) throw new Error("An order supports at most 200 material lines.");
  return { items: [...existing, ...additions], addedCount: additions.length };
}

/** Group presentation by bin while preserving the flat API item order and indexes. */
export function groupTransferOrderLines(items, singleBin = false) {
  if (singleBin) {
    const bins = [...new Set(items.map(item => item.source_bin_code).filter(Boolean))];
    return [{ key: "single-bin", binCode: bins.length === 1 ? bins[0] : "", entries: items.map((item, index) => ({ item, index })) }];
  }
  const groups = new Map();
  items.forEach((item, index) => {
    const key = item.source_bin_code ? `bin:${item.source_bin_code}` : `empty:${index}`;
    if (!groups.has(key)) groups.set(key, { key, binCode: item.source_bin_code || "", entries: [] });
    groups.get(key).entries.push({ item, index });
  });
  return [...groups.values()];
}

export function selectableTransferMaterials(stockRows, items, index) {
  const current = items[index];
  if (!current) return [];
  const used = new Set(items.filter((item, i) => i !== index && item.source_bin_code === current.source_bin_code).map(item => item.material_code).filter(Boolean));
  return stockRows.filter(row => row.bin_code === current.source_bin_code && (row.material_code === current.material_code || !used.has(row.material_code)));
}

export function validateUniqueTransferMaterials(items) {
  const selected = new Set();
  for (const item of items) {
    if (!item.source_bin_code || !item.material_code) continue;
    const key = `${item.source_bin_code}|${item.material_code}`;
    if (selected.has(key)) throw new Error(`${item.material_code} is already selected in ${item.source_bin_code}. Use one material row per bin.`);
    selected.add(key);
  }
}

export function validateSingleTransferSourceBin(items) {
  const bins = new Set(items.map(item => item.source_bin_code).filter(Boolean));
  if (bins.size > 1) throw new Error("Bin-to-Bin transfer uses one source bin. Select a source bin for all materials.");
}
