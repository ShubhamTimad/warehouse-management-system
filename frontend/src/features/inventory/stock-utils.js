function binKey(quant) {
  return quant.bin_id ?? quant.bin_code ?? quant.id;
}

export function getRackCodeFromBin(quantOrSummary) {
  if (!quantOrSummary) return null;
  const directRack =
    quantOrSummary.rack_code ??
    quantOrSummary.rackCode ??
    quantOrSummary.rack_name ??
    quantOrSummary.rack;
  if (directRack) return directRack;

  const binCode = quantOrSummary.binCode ?? quantOrSummary.bin_code ?? "";
  const match = binCode.match(/^BIN-([A-Z0-9]+)-(\d+)-[A-Z0-9]+$/i);
  if (match) {
    const section = match[1];
    const rackNum = match[2];
    return `RK-${section}-${rackNum}`;
  }
  return null;
}

export function buildBinStockSummaries(quants) {
  const grouped = new Map();
  const safeQuants = Array.isArray(quants)
    ? quants
    : Array.isArray(quants?.items)
    ? quants.items
    : Array.isArray(quants?.data)
    ? quants.data
    : [];

  for (const quant of safeQuants) {
    if (!quant || (!quant.bin_code && !quant.bin_id)) {
      continue;
    }
    // Zero-qty quants are kept for material threshold / out-of-stock, not bin occupancy.
    if (Number(quant.available_qty ?? quant.quantity ?? 0) <= 0) {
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
        (sum, row) => sum + Number(row.available_qty ?? row.quantity ?? 0),
        0,
      );
      const materialsList = Array.from(
        new Set(rows.map((row) => row.material_code).filter(Boolean)),
      );
      const materialNamesList = Array.from(
        new Set(rows.map((row) => row.material_name).filter(Boolean)),
      );

      const rackCode = getRackCodeFromBin(first);

      return {
        binId: binKey(first),
        binCode: first.bin_code ?? "—",
        warehouseCode: first.warehouse_code ?? "—",
        plantCode: first.plant_code ?? "—",
        rackCode,
        storageLocationCode:
          first.storage_location_code ??
          first.storageLocationCode ??
          first.sl_code ??
          rows.find((r) => r.storage_location_code || r.storageLocationCode)?.storage_location_code ??
          rows.find((r) => r.storageLocationCode)?.storageLocationCode ??
          null,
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

export function enrichBinStockLines(quants = [], labels = [], tasks = [], goodsReceipts = []) {
  const safeQuants = Array.isArray(quants)
    ? quants
    : Array.isArray(quants?.items)
    ? quants.items
    : Array.isArray(quants?.data)
    ? quants.data
    : [];
  const safeLabels = Array.isArray(labels)
    ? labels
    : Array.isArray(labels?.items)
    ? labels.items
    : Array.isArray(labels?.data)
    ? labels.data
    : [];
  const safeTasks = Array.isArray(tasks)
    ? tasks
    : Array.isArray(tasks?.items)
    ? tasks.items
    : Array.isArray(tasks?.data)
    ? tasks.data
    : [];
  const safeGRs = Array.isArray(goodsReceipts)
    ? goodsReceipts
    : Array.isArray(goodsReceipts?.items)
    ? goodsReceipts.items
    : Array.isArray(goodsReceipts?.data)
    ? goodsReceipts.data
    : [];

  return quants.map((quant) => {
    // 1. Direct quant property
    let grNo =
      quant.goods_receipt_no ??
      quant.goodsReceiptNo ??
      quant.document_no ??
      quant.gr_no ??
      null;

    // 2. Match in labels by SU, Batch, Serial, or Material Code
    if (!grNo) {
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
        ) ??
        safeLabels.find(
          (row) =>
            row.material_code === quant.material_code &&
            row.serial_no &&
            quant.serial_no &&
            row.serial_no === quant.serial_no,
        ) ??
        safeLabels.find(
          (row) =>
            row.material_code === quant.material_code &&
            row.document_no,
        );

      if (label?.document_no) {
        grNo = label.document_no;
      }
    }

    // 3. Match putaway task
    const putawayTask = safeTasks
      .filter(
        (task) =>
          task.task_type === "PUTAWAY" &&
          task.material_code === quant.material_code &&
          (task.to_bin_code === quant.bin_code ||
            (task.to_bin_id && quant.bin_id && task.to_bin_id === quant.bin_id)) &&
          (!quant.su_no || !task.su_no || task.su_no === quant.su_no) &&
          (!quant.serial_no || !task.serial_no || task.serial_no === quant.serial_no),
      )
      .sort((left, right) => {
        const leftTime = Date.parse(left.confirmed_at ?? left.updated_at ?? 0);
        const rightTime = Date.parse(right.confirmed_at ?? right.updated_at ?? 0);
        return rightTime - leftTime;
      })[0];

    if (!grNo && putawayTask) {
      grNo = putawayTask.document_no ?? putawayTask.reference_doc_no ?? null;
    }

    // 4. Match Goods Receipts list by material_codes array, items, or material_code
    if (!grNo && safeGRs.length > 0) {
      const matchedGR =
        safeGRs.find((gr) =>
          Array.isArray(gr.material_codes) && gr.material_codes.includes(quant.material_code),
        ) ??
        safeGRs.find((gr) =>
          (gr.items || []).some((item) => item.material_code === quant.material_code),
        ) ??
        safeGRs.find((gr) => gr.material_code === quant.material_code);

      if (matchedGR) {
        grNo = matchedGR.document_no ?? matchedGR.external_reference_no ?? null;
      }
    }

    // 5. General task or label fallback for any document_no
    if (!grNo) {
      const matchedLabel = safeLabels.find((row) => row.material_code === quant.material_code && row.document_no);
      if (matchedLabel?.document_no) {
        grNo = matchedLabel.document_no;
      }
    }

    if (!grNo) {
      const matchedTask = safeTasks.find(
        (t) => t.material_code === quant.material_code && (t.document_no || t.reference_doc_no),
      );
      if (matchedTask) {
        grNo = matchedTask.document_no ?? matchedTask.reference_doc_no ?? null;
      }
    }

    let finalGrNo = grNo;
    if (typeof finalGrNo === "string" && /^GR-\d{20}$/i.test(finalGrNo.trim())) {
      finalGrNo = finalGrNo.trim().substring(0, 17);
    }

    return {
      ...quant,
      goodsReceiptNo: finalGrNo,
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
    summary.rackCode,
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
    bin.rack_code,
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
