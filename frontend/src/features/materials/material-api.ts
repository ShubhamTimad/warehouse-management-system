import { api } from "../../lib/api";
import type {
  InventoryQuantPublic,
  MaterialCreateRequest,
  MaterialGoodsReceiptHistoryPublic,
  MaterialMovementHistoryPublic,
  MaterialPublic,
  MaterialUpdateRequest,
} from "../../types/api";
import type { MaterialFormState } from "../admin/types";

export interface MaterialFormValues {
  material_code: string;
  material_name: string;
  material_description: string;
  base_uom: string;
  material_group: string;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
}

export function materialToFormState(material: MaterialPublic): MaterialFormState {
  return {
    material_code: material.material_code,
    material_name: material.material_name,
    material_description: material.material_description ?? "",
    base_uom: material.base_uom,
    material_group: material.material_group ?? "",
    is_batch_managed: material.is_batch_managed,
    is_serial_managed: material.is_serial_managed,
  };
}

export async function loadMaterials(search?: string): Promise<MaterialPublic[]> {
  const query = search?.trim() ? `?search=${encodeURIComponent(search.trim())}&limit=500` : "?limit=500";
  return api.get<MaterialPublic[]>(`/warehouse/materials${query}`, { auth: true });
}

export async function createMaterial(form: MaterialFormValues): Promise<MaterialPublic> {
  const payload: MaterialCreateRequest = {
    material_code: form.material_code.trim().toUpperCase(),
    material_name: form.material_name.trim(),
    material_description: form.material_description.trim() || null,
    base_uom: form.base_uom.trim().toUpperCase(),
    material_group: form.material_group.trim().toUpperCase() || null,
    is_batch_managed: form.is_batch_managed,
    is_serial_managed: form.is_serial_managed,
  };
  return api.post<MaterialPublic>("/warehouse/materials", payload, { auth: true });
}

function buildMaterialUpdatePayload(form: MaterialFormValues): MaterialUpdateRequest {
  return {
    material_name: form.material_name.trim(),
    material_description: form.material_description.trim() || null,
    base_uom: form.base_uom.trim().toUpperCase(),
    material_group: form.material_group.trim().toUpperCase() || null,
    is_batch_managed: form.is_batch_managed,
    is_serial_managed: form.is_serial_managed,
  };
}

export async function updateMaterial(
  materialCode: string,
  form: MaterialFormValues,
): Promise<MaterialPublic> {
  const payload = buildMaterialUpdatePayload(form);
  return api.patch<MaterialPublic>(
    `/warehouse/materials/${encodeURIComponent(materialCode.trim().toUpperCase())}`,
    payload,
    { auth: true },
  );
}

export async function loadMaterialInventoryQuants(materialCode: string): Promise<InventoryQuantPublic[]> {
  return api.get<InventoryQuantPublic[]>(
    `/warehouse/inventory/quants?material_code=${encodeURIComponent(materialCode.trim().toUpperCase())}&only_positive=true&limit=500`,
    { auth: true },
  );
}

export async function loadMaterialGoodsReceiptHistory(
  materialCode: string,
): Promise<MaterialGoodsReceiptHistoryPublic[]> {
  return api.get<MaterialGoodsReceiptHistoryPublic[]>(
    `/warehouse/materials/${encodeURIComponent(materialCode.trim().toUpperCase())}/goods-receipts?limit=500`,
    { auth: true },
  );
}

export async function loadMaterialMovementHistory(
  materialCode: string,
): Promise<MaterialMovementHistoryPublic> {
  return api.get<MaterialMovementHistoryPublic>(
    `/warehouse/materials/${encodeURIComponent(materialCode.trim().toUpperCase())}/movement-history?limit=500`,
    { auth: true },
  );
}

export async function loadAllInventoryQuants(): Promise<InventoryQuantPublic[]> {
  return api.get<InventoryQuantPublic[]>("/warehouse/inventory/quants?only_positive=true&limit=500", {
    auth: true,
  });
}
