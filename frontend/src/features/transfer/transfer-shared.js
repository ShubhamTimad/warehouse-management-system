export { downloadXlsx, downloadCsv } from "@/utils/excel-export";

export function matchesTransferBinSearch(bin, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    bin.bin_code,
    bin.bin_name ?? "",
    bin.warehouse_code ?? "",
    bin.plant_code ?? "",
    bin.storage_location_code ?? "",
    bin.storage_location_name ?? "",
    bin.storage_type_code ?? "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

export function matchesTransferStorageLocationSearch(location, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    location.storage_location_code,
    location.storage_location_name ?? "",
    location.warehouse_code ?? "",
    location.plant_code ?? "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

export function buildTransferStorageLocationOptions(bins, options) {
  const grouped = new Map();
  const normalizedPlant = options?.plantCode?.trim().toUpperCase() ?? "";
  const normalizedExclude =
    options?.excludeStorageLocationCode?.trim().toUpperCase() ?? "";

  for (const bin of bins) {
    const storageLocationCode =
      bin.storage_location_code?.trim().toUpperCase() ?? "";
    if (!storageLocationCode) {
      continue;
    }

    if (
      options?.hasStockOnly &&
      !(bin.stock_positions && bin.stock_positions > 0)
    ) {
      continue;
    }

    if (
      normalizedPlant &&
      (bin.plant_code ?? "").toUpperCase() !== normalizedPlant
    ) {
      continue;
    }

    if (normalizedExclude && storageLocationCode === normalizedExclude) {
      continue;
    }

    const key = `${(bin.plant_code ?? "").toUpperCase()}::${storageLocationCode}`;
    const existing = grouped.get(key);
    grouped.set(key, {
      storage_location_code: storageLocationCode,
      storage_location_name:
        bin.storage_location_name ?? existing?.storage_location_name ?? null,
      warehouse_code: bin.warehouse_code ?? existing?.warehouse_code ?? null,
      plant_code: bin.plant_code ?? existing?.plant_code ?? null,
      bin_count: (existing?.bin_count ?? 0) + 1,
      has_stock:
        Boolean(existing?.has_stock) ||
        Boolean(bin.stock_positions && bin.stock_positions > 0),
    });
  }

  return Array.from(grouped.values()).sort((left, right) =>
    left.storage_location_code.localeCompare(right.storage_location_code),
  );
}

export function matchesTransferDocumentSearch(document, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const meta = document?.meta_json || {};
  const materials = Array.isArray(document?.material_codes)
    ? document.material_codes.join(" ")
    : "";
  return [
    document?.document_no,
    document?.external_reference_no ?? "",
    document?.plant_code ?? "",
    document?.warehouse_code ?? "",
    document?.status,
    materials,
    meta.source_storage_location_code ?? "",
    meta.destination_storage_location_code ?? "",
    meta.from_bin_code ?? "",
    meta.to_bin_code ?? "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

export function transferDisplayStatus(status) {
  const normalized = String(status || "")
    .trim()
    .toUpperCase();
  if (
    normalized === "POSTED" ||
    normalized === "CLOSED" ||
    normalized === "COMPLETED" ||
    normalized === "CONFIRMED"
  ) {
    return "COMPLETED";
  }
  if (normalized === "IN_PROGRESS" || normalized === "PARTIAL") {
    return "IN PROGRESS";
  }
  if (!normalized) return "Unknown";
  return normalized.replace(/_/g, " ");
}

export function transferStatusBucket(status) {
  const normalized = String(status || "")
    .trim()
    .toUpperCase();
  if (
    normalized === "POSTED" ||
    normalized === "CLOSED" ||
    normalized === "COMPLETED" ||
    normalized === "CONFIRMED"
  ) {
    return "completed";
  }
  if (normalized === "IN_PROGRESS" || normalized === "PARTIAL") {
    return "in_progress";
  }
  if (
    normalized === "OPEN" ||
    normalized === "DRAFT" ||
    normalized === "CREATED"
  ) {
    return "open";
  }
  return "open";
}

/**
 * Document-level open / completed for dashboard Task Progress.
 * Transfers are posted or not: OPEN, DRAFT, PARTIAL, and IN_PROGRESS all count as open.
 */
export function isWarehouseTransferDocument(doc) {
  if (!doc) return false;
  const op = String(doc.meta_json?.operation || "").toLowerCase();
  const transferType = String(doc.meta_json?.transfer_type || "").toUpperCase();
  if (op === "warehouse_transfer" || transferType === "WAREHOUSE") return true;
  if (op === "plant_transfer" || transferType === "PLANT") return false;
  const srcPlant = String(doc.plant_code || "").trim().toUpperCase();
  const destPlant = String(doc.meta_json?.destination_plant_code || "").trim().toUpperCase();
  return Boolean(srcPlant && destPlant && srcPlant === destPlant);
}

export function transferMatchesActiveWarehouse(doc, warehouseCode) {
  const active = String(warehouseCode || "").trim().toUpperCase();
  if (!active || active === "ALL") return true;
  const srcWh = String(doc?.warehouse_code || "").trim().toUpperCase();
  const destWh = String(doc?.meta_json?.destination_warehouse_code || "").trim().toUpperCase();
  if (!srcWh && !destWh) return true;
  return srcWh === active || destWh === active;
}

export function countBinTransferDocumentsByStatus(documents = []) {
  let open = 0;
  let done = 0;
  (documents || []).forEach((doc) => {
    const bucket = transferStatusBucket(doc?.status);
    if (bucket === "completed") done += 1;
    else open += 1;
  });
  return { open, inProgress: 0, done };
}

export const transferCompactCellClass = "py-2.5";

export function matchesTransferSourceSearch(quant, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    quant.material_code,
    quant.material_name ?? "",
    quant.bin_code ?? "",
    quant.batch_code ?? "",
    quant.su_no ?? "",
    quant.warehouse_code ?? "",
    quant.plant_code ?? "",
    quant.storage_type_name ?? "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}
