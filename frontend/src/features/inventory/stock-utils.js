function binKey(quant) {
  return quant.bin_id ?? quant.bin_code ?? quant.id;
}

export function buildBinStockSummaries(quants) {
  const grouped = new Map();

  for (const quant of quants) {
    if (!quant.bin_code && !quant.bin_id) {
      continue;
    }
    const key = binKey(quant);
    const current = grouped.get(key) ?? [];
    current.push(quant);
    grouped.set(key, current);
  }

  return [...grouped.entries()]
    .map(([, rows]) => {
      const first = rows[0];
      const totalAvailableQty = rows.reduce(
        (sum, row) => sum + Number(row.available_qty),
        0,
      );
      const materialsList = Array.from(
        new Set(rows.map((row) => row.material_code).filter(Boolean)),
      );
      const materialNamesList = Array.from(
        new Set(rows.map((row) => row.material_name).filter(Boolean)),
      );

      return {
        binId: binKey(first),
        binCode: first.bin_code ?? "—",
        warehouseCode: first.warehouse_code ?? "—",
        plantCode: first.plant_code ?? "—",
        storageTypeCode: first.storage_type_code,
        storageLocationCode: first.storage_location_code,
        materialsList,
        materialCodeDisplay: materialsList.length > 0 ? materialsList.join(", ") : "—",
        materialNamesList,
        materialCount: materialsList.length,
        positionCount: rows.length,
        totalAvailableQty,
      };
    })
    .sort((left, right) => left.binCode.localeCompare(right.binCode));
}

export function enrichBinStockLines(quants = [], labels = [], tasks = []) {
  if (!Array.isArray(quants)) return [];
  const safeLabels = Array.isArray(labels) ? labels : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  return quants.map((quant) => {
    const label =
      safeLabels.find(
        (row) =>
          row.material_code === quant.material_code &&
          row.su_no &&
          quant.su_no &&
          row.su_no === quant.su_no,
      ) ??
      safeLabels.find(
        (row) =>
          row.material_code === quant.material_code &&
          row.batch_code &&
          quant.batch_code &&
          row.batch_code === quant.batch_code,
      );

    const putawayTask = safeTasks
      .filter(
        (task) =>
          task.task_type === "PUTAWAY" &&
          task.status === "COMPLETED" &&
          task.material_code === quant.material_code &&
          (task.to_bin_code === quant.bin_code ||
            (task.to_bin_id &&
              quant.bin_id &&
              task.to_bin_id === quant.bin_id)) &&
          (!quant.su_no || !task.su_no || task.su_no === quant.su_no),
      )
      .sort((left, right) => {
        const leftTime = Date.parse(left.confirmed_at ?? left.updated_at);
        const rightTime = Date.parse(right.confirmed_at ?? right.updated_at);
        return rightTime - leftTime;
      })[0];

    return {
      ...quant,
      goodsReceiptNo: label?.document_no ?? putawayTask?.document_no ?? null,
      putawayDate: putawayTask?.confirmed_at ?? quant.updated_at ?? null,
    };
  });
}

export function matchesBinSummarySearch(summary, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  return [
    summary.binCode,
    summary.warehouseCode,
    summary.plantCode,
    summary.storageTypeCode,
    summary.storageLocationCode,
    summary.materialCodeDisplay,
    ...(summary.materialsList ?? []),
    ...(summary.materialNamesList ?? []),
  ].some((value) => value?.toLowerCase().includes(normalized));
}

export function matchesEmptyBinSearch(
  bin,

  query,
) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  return [
    bin.bin_code,
    bin.bin_name,
    bin.warehouse_code,
    bin.plant_code,
    bin.storage_type_code,
    bin.storage_location_code,
  ].some((value) => value?.toLowerCase().includes(normalized));
}

export function downloadCsv(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((line) =>
      line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
