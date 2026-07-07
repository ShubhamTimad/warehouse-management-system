import type { InventoryQuantPublic, WarehouseDocumentPublic } from "@/types/api";

export { downloadCsv } from "@/features/inbound/inbound-shared";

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
