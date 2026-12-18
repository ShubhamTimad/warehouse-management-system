import { api } from "../../lib/api";

export function parseAttachments(material) {
  if (!material) return [];
  if (Array.isArray(material.attachments)) {
    return material.attachments;
  }
  const rawUrl = material.attachment_url;
  const rawName = material.attachment_name;
  if (!rawUrl) return [];

  if (typeof rawUrl === "string" && rawUrl.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(rawUrl);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && item.url);
      }
    } catch {
      // not json
    }
  }

  return [
    {
      name: rawName || "attachment",
      url: rawUrl,
    },
  ];
}

export function serializeAttachments(attachments = []) {
  if (!attachments || attachments.length === 0) {
    return {
      attachment_url: null,
      attachment_name: null,
    };
  }
  if (attachments.length === 1) {
    return {
      attachment_url: attachments[0].url,
      attachment_name: attachments[0].name,
    };
  }
  return {
    attachment_url: JSON.stringify(attachments),
    attachment_name: `${attachments.length} files (${attachments.map((a) => a.name).join(", ")})`.slice(0, 255),
  };
}

export function materialToFormState(material) {
  const isSerial = Boolean(material.is_serial_managed);
  const isBatch = Boolean(material.is_batch_managed) && !isSerial;
  const attachments = parseAttachments(material);
  const serialized = serializeAttachments(attachments);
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
    attachments,
    attachment_url: serialized.attachment_url ?? "",
    attachment_name: serialized.attachment_name ?? "",
  };
}

export const MATERIAL_LIST_PAGE_SIZE = 20;

/** Server-paginated Material Master list (slim rows + X-Total-Count). */
export async function loadMaterialsPage({
  page = 1,
  pageSize = MATERIAL_LIST_PAGE_SIZE,
  search,
  stockStatus,
  warehouseCode,
} = {}) {
  const params = new URLSearchParams({
    page: String(Math.max(1, page)),
    page_size: String(Math.min(500, Math.max(1, pageSize))),
  });
  if (search?.trim()) {
    params.set("search", search.trim());
  }
  if (stockStatus && String(stockStatus).trim()) {
    params.set("stock_status", String(stockStatus).trim().toUpperCase());
  }
  if (warehouseCode && String(warehouseCode).trim()) {
    params.set("warehouse_code", String(warehouseCode).trim().toUpperCase());
  }
  return api.getPage(`/warehouse/materials?${params.toString()}`, { auth: true });
}

/** Legacy limit-only fetch. Prefer loadMaterialsPage for Material Master. */
export async function loadMaterials(search, options = {}) {
  const opts = typeof search === "object" && search !== null ? search : options;
  const searchTerm = typeof search === "string" ? search : opts.search;
  const params = new URLSearchParams();
  params.set("limit", String(opts.limit ?? 500));
  if (searchTerm?.trim()) {
    params.set("search", searchTerm.trim());
  }
  if (opts.stockStatus && String(opts.stockStatus).trim()) {
    params.set("stock_status", String(opts.stockStatus).trim().toUpperCase());
  }
  if (opts.warehouseCode && String(opts.warehouseCode).trim()) {
    params.set("warehouse_code", String(opts.warehouseCode).trim().toUpperCase());
  }
  if (opts.includeAttachments === false) {
    params.set("include_attachments", "false");
  }
  return api.get(`/warehouse/materials?${params.toString()}`, { auth: true });
}

export async function loadMaterialDetail(materialCode, options = {}) {
  const params = new URLSearchParams();
  if (options.warehouseCode && String(options.warehouseCode).trim()) {
    params.set("warehouse_code", String(options.warehouseCode).trim().toUpperCase());
  }
  const qs = params.toString();
  return api.get(`/warehouse/materials/${encodeURIComponent(materialCode)}${qs ? `?${qs}` : ""}`, { auth: true });
}

export async function loadMaterialStockSummary(options = {}) {
  const params = new URLSearchParams();
  if (options.warehouseCode && String(options.warehouseCode).trim()) {
    params.set("warehouse_code", String(options.warehouseCode).trim().toUpperCase());
  }
  if (options.search && String(options.search).trim()) {
    params.set("search", String(options.search).trim());
  }
  const qs = params.toString();
  return api.get(`/warehouse/materials/stock-summary${qs ? `?${qs}` : ""}`, { auth: true });
}

export async function createMaterial(form) {
  const attachmentData =
    form.attachments !== undefined
      ? serializeAttachments(form.attachments)
      : {
          attachment_url: form.attachment_url?.trim() || null,
          attachment_name: form.attachment_name?.trim() || null,
        };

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
    attachment_url: attachmentData.attachment_url,
    attachment_name: attachmentData.attachment_name,
  };
  return api.post("/warehouse/materials", payload, { auth: true });
}

function buildMaterialUpdatePayload(form) {
  const attachmentData =
    form.attachments !== undefined
      ? serializeAttachments(form.attachments)
      : {
          attachment_url: form.attachment_url?.trim() || null,
          attachment_name: form.attachment_name?.trim() || null,
        };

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
    attachment_url: attachmentData.attachment_url,
    attachment_name: attachmentData.attachment_name,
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
