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
