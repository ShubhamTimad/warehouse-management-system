import type { InventoryQuantPublic, WarehouseDocumentPublic } from "@/types/api";

export { downloadCsv } from "@/features/inbound/inbound-shared";

export interface TransferBinOption {
  bin_code: string;
  bin_name: string | null;
  warehouse_code: string | null;
  plant_code: string | null;
  storage_location_code?: string | null;
  storage_location_name?: string | null;
  storage_type_code: string | null;
  stock_positions?: number;
}

export interface TransferStorageLocationOption {
  storage_location_code: string;
  storage_location_name: string | null;
  warehouse_code: string | null;
  plant_code: string | null;
  bin_count: number;
  has_stock: boolean;
}

export interface TransferBinDetails extends TransferBinOption {
  plant_name: string | null;
  warehouse_name: string | null;
  storage_location_code: string | null;
  storage_location_name: string | null;
  storage_type_name: string | null;
}

export function matchesTransferBinSearch(bin: TransferBinOption, query: string): boolean {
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

export function matchesTransferStorageLocationSearch(
  location: TransferStorageLocationOption,
  query: string,
): boolean {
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

export function buildTransferStorageLocationOptions(
  bins: Iterable<TransferBinOption>,
  options?: {
    hasStockOnly?: boolean;
    plantCode?: string | null;
    excludeStorageLocationCode?: string | null;
  },
): TransferStorageLocationOption[] {
  const grouped = new Map<string, TransferStorageLocationOption>();
  const normalizedPlant = options?.plantCode?.trim().toUpperCase() ?? "";
  const normalizedExclude = options?.excludeStorageLocationCode?.trim().toUpperCase() ?? "";

  for (const bin of bins) {
    const storageLocationCode = bin.storage_location_code?.trim().toUpperCase() ?? "";
    if (!storageLocationCode) {
      continue;
    }

    if (options?.hasStockOnly && !(bin.stock_positions && bin.stock_positions > 0)) {
      continue;
    }

    if (normalizedPlant && (bin.plant_code ?? "").toUpperCase() !== normalizedPlant) {
      continue;
    }

    if (normalizedExclude && storageLocationCode === normalizedExclude) {
      continue;
    }

    const key = `${(bin.plant_code ?? "").toUpperCase()}::${storageLocationCode}`;
    const existing = grouped.get(key);
    grouped.set(key, {
      storage_location_code: storageLocationCode,
      storage_location_name: bin.storage_location_name ?? existing?.storage_location_name ?? null,
      warehouse_code: bin.warehouse_code ?? existing?.warehouse_code ?? null,
      plant_code: bin.plant_code ?? existing?.plant_code ?? null,
      bin_count: (existing?.bin_count ?? 0) + 1,
      has_stock: Boolean(existing?.has_stock) || Boolean(bin.stock_positions && bin.stock_positions > 0),
    });
  }

  return Array.from(grouped.values()).sort((left, right) =>
    left.storage_location_code.localeCompare(right.storage_location_code),
  );
}

export function matchesTransferDocumentSearch(document: WarehouseDocumentPublic, query: string): boolean {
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

export function matchesTransferSourceSearch(quant: InventoryQuantPublic, query: string): boolean {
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
