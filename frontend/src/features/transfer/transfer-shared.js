export { downloadCsv } from "@/features/inbound/inbound-shared";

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
  return [
    document.document_no,
    document.external_reference_no ?? "",
    document.plant_code ?? "",
    document.warehouse_code ?? "",
    document.status,
    document.material_codes.join(" "),
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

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

export const transferCompactCellClass = "py-2.5";
