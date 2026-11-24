import { api } from "../../lib/api";

export function materialToFormState(material) {
  const isSerial = Boolean(material.is_serial_managed);
  const isBatch = Boolean(material.is_batch_managed) && !isSerial;
  return {
    material_code: material.material_code,
    material_name: material.material_name,
    material_description: material.material_description ?? "",
    base_uom: material.base_uom,
    material_group: material.material_group ?? "",
    is_batch_managed: isBatch,
    is_serial_managed: isSerial,
    shelf_life_days: material.shelf_life_days != null ? String(material.shelf_life_days) : "",
    reorder_level: material.reorder_level != null ? String(material.reorder_level) : "",
    image_url: material.image_url ?? "",
    attachment_url: material.attachment_url ?? "",
    attachment_name: material.attachment_name ?? "",
  };
}

export async function loadMaterials(search) {
  const query = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}&limit=500`
    : "?limit=500";
  return api.get(`/warehouse/materials${query}`, { auth: true });
}

export async function createMaterial(form) {
  const payload = {
    material_code: form.material_code.trim().toUpperCase(),
    material_name: form.material_name.trim(),
    material_description: form.material_description?.trim() || null,
    base_uom: form.base_uom.trim().toUpperCase(),
    material_group: form.material_group?.trim()?.toUpperCase() || null,
    is_batch_managed: Boolean(form.is_batch_managed),
    is_serial_managed: Boolean(form.is_serial_managed),
    shelf_life_days: form.shelf_life_days !== "" && form.shelf_life_days != null ? parseInt(form.shelf_life_days, 10) : null,
    reorder_level: form.reorder_level !== "" && form.reorder_level != null ? parseFloat(form.reorder_level) : null,
    image_url: form.image_url?.trim() || null,
    attachment_url: form.attachment_url?.trim() || null,
    attachment_name: form.attachment_name?.trim() || null,
  };
  return api.post("/warehouse/materials", payload, { auth: true });
}

function buildMaterialUpdatePayload(form) {
  return {
    material_name: form.material_name.trim(),
    material_description: form.material_description?.trim() || null,
    base_uom: form.base_uom.trim().toUpperCase(),
    material_group: form.material_group?.trim()?.toUpperCase() || null,
    is_batch_managed: Boolean(form.is_batch_managed),
    is_serial_managed: Boolean(form.is_serial_managed),
    shelf_life_days: form.shelf_life_days !== "" && form.shelf_life_days != null ? parseInt(form.shelf_life_days, 10) : null,
    reorder_level: form.reorder_level !== "" && form.reorder_level != null ? parseFloat(form.reorder_level) : null,
    image_url: form.image_url?.trim() || null,
    attachment_url: form.attachment_url?.trim() || null,
    attachment_name: form.attachment_name?.trim() || null,
  };
}

export async function updateMaterial(materialCode, form) {
  const payload = buildMaterialUpdatePayload(form);
  return api.patch(
    `/warehouse/materials/${encodeURIComponent(materialCode.trim().toUpperCase())}`,
    payload,
    { auth: true },
  );
}

export async function loadMaterialInventoryQuants(materialCode) {
  return api.get(
    `/warehouse/inventory/quants?material_code=${encodeURIComponent(materialCode.trim().toUpperCase())}&only_positive=true&limit=500`,
    { auth: true },
  );
}

export async function loadMaterialGoodsReceiptHistory(materialCode) {
  return api.get(
    `/warehouse/materials/${encodeURIComponent(materialCode.trim().toUpperCase())}/goods-receipts?limit=500`,
    { auth: true },
  );
}

export async function loadMaterialMovementHistory(materialCode) {
  return api.get(
    `/warehouse/materials/${encodeURIComponent(materialCode.trim().toUpperCase())}/movement-history?limit=500`,
    { auth: true },
  );
}

export async function loadAllInventoryQuants() {
  return api.get("/warehouse/inventory/quants?only_positive=true&limit=500", {
    auth: true,
  });
}

export async function downloadMaterialImportTemplate() {
  return api.download("/warehouse/materials/import-template", { auth: true });
}

export async function importMaterials(formData) {
  return api.post("/warehouse/materials/import", formData, {
    auth: true,
    headers: {},
  });
}

export async function downloadMaterialExport() {
  return api.download("/warehouse/materials/export", { auth: true });
}
