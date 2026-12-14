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
