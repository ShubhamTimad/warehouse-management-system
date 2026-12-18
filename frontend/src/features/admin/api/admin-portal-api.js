import { api } from "../../../lib/api";
import { isScanModeRfid, scanModeFromRfid } from "../utils";

export {
  createMaterial,
  loadAllInventoryQuants,
  loadMaterialDetail,
  loadMaterialGoodsReceiptHistory,
  loadMaterialInventoryQuants,
  loadMaterialMovementHistory,
  loadMaterials,
  updateMaterial,
} from "../../materials/material-api";

async function safeGet(url, fallback) {
  try {
    return await api.get(url, { auth: true });
  } catch (err) {
    console.warn(`[AdminPortal] API ${url} failed, using fallback:`, err);
    return fallback;
  }
}

export async function loadAdminPortalData({ settingsOnly = false } = {}) {
  // Settings must not wait for unrelated operational and user directories.
  const get = (url, fallback) => {
    const needed = url.startsWith("/admin/settings/") ||
      url.startsWith("/admin/org-units?") || url.startsWith("/admin/warehouses?");
    return settingsOnly && !needed ? Promise.resolve(fallback) : safeGet(url, fallback);
  };
  const [
    users,
    roles,
    permissionCatalog,
    plants,
    warehouses,
    storageLocations,
    racks,
    bins,
    passwordPolicy,
    authPolicy,
    sessionIdle,
    financialYear,
    warehouseCodeSettings,
    suppliers,
  ] = await Promise.all([
    get("/admin/users?limit=200", []),
    get("/admin/roles?limit=200", []),
    get("/admin/permissions/catalog", { modules: [] }),
    get("/admin/org-units?type=PLANT&limit=500", []),
    get("/admin/warehouses?limit=200", { items: [] }),
    get("/admin/storage-locations?limit=200", { items: [] }),
    get("/admin/racks?limit=200", { items: [] }),
    get("/admin/bins?limit=200", { items: [] }),
    get("/admin/settings/password-policy", { min_length: 8, require_uppercase: true, require_numbers: true, require_special_chars: true }),
    get("/admin/settings/auth-policy", { password_enabled: true, mfa_enabled: false, captcha_enabled: false }),
    get("/admin/settings/session-idle", { idle_timeout_minutes: 30 }),
    get("/admin/settings/financial-year", { current_financial_year: "2025-2026" }),
    get("/admin/settings/warehouse-codes", { auto_generate: true }),
    get("/warehouse/suppliers?limit=500", []),
  ]);

  return {
    users: Array.isArray(users) ? users : [],
    roles: Array.isArray(roles) ? roles : [],
    permissionCatalog: permissionCatalog ?? { modules: [] },
    plants: Array.isArray(plants) ? plants : [],
    warehouses: Array.isArray(warehouses?.items) ? warehouses.items : [],
    storageLocations: Array.isArray(storageLocations?.items) ? storageLocations.items : [],
    racks: Array.isArray(racks?.items) ? racks.items : [],
    bins: Array.isArray(bins?.items) ? bins.items : [],
    suppliers: Array.isArray(suppliers) ? suppliers : [],
    passwordPolicy: passwordPolicy ?? {},
    authPolicy: authPolicy ?? {},
    sessionIdle: sessionIdle ?? {},
    financialYear: financialYear ?? {},
    warehouseCodeSettings: warehouseCodeSettings ?? {},
  };
}

export async function loadAdminMasterData() {
  const [
    plants,
    warehouses,
    storageLocations,
    racks,
    bins,
    suppliers,
  ] = await Promise.all([
    safeGet("/admin/org-units?type=PLANT&limit=500", []),
    safeGet("/admin/warehouses?limit=200", { items: [] }),
    safeGet("/admin/storage-locations?limit=200", { items: [] }),
    safeGet("/admin/racks?limit=200", { items: [] }),
    safeGet("/admin/bins?limit=200", { items: [] }),
    safeGet("/warehouse/suppliers?limit=500", []),
  ]);

  return {
    plants: Array.isArray(plants) ? plants : [],
    warehouses: Array.isArray(warehouses?.items) ? warehouses.items : [],
    storageLocations: Array.isArray(storageLocations?.items) ? storageLocations.items : [],
    racks: Array.isArray(racks?.items) ? racks.items : [],
    bins: Array.isArray(bins?.items) ? bins.items : [],
    suppliers: Array.isArray(suppliers) ? suppliers : [],
  };
}

/** Load bins (and related masters) scoped to a warehouse — bypasses the global 200 cap. */
export async function loadBinsForWarehouse(warehouseId) {
  if (!warehouseId) {
    const [bins, storageLocations, racks] = await Promise.all([
      safeGet("/admin/bins?limit=200", { items: [] }),
      safeGet("/admin/storage-locations?limit=200", { items: [] }),
      safeGet("/admin/racks?limit=200", { items: [] }),
    ]);
    return {
      bins: Array.isArray(bins?.items) ? bins.items : [],
      storageLocations: Array.isArray(storageLocations?.items) ? storageLocations.items : [],
      racks: Array.isArray(racks?.items) ? racks.items : [],
      total: Number(bins?.total) || 0,
    };
  }

  const params = new URLSearchParams({
    warehouse_id: warehouseId,
    limit: "5000",
  });

  const [bins, storageLocations, racks] = await Promise.all([
    safeGet(`/admin/bins?${params}`, { items: [], total: 0 }),
    safeGet(`/admin/storage-locations?${params}`, { items: [], total: 0 }),
    safeGet(`/admin/racks?${params}`, { items: [], total: 0 }),
  ]);

  return {
    bins: Array.isArray(bins?.items) ? bins.items : [],
    storageLocations: Array.isArray(storageLocations?.items)
      ? storageLocations.items
      : [],
    racks: Array.isArray(racks?.items) ? racks.items : [],
    total: Number(bins?.total) || 0,
  };
}

export function saveSupplier(form) {
  const payload = {
    supplier_code: form.supplier_code.trim(),
    supplier_name: form.supplier_name.trim(),
    supplier_display: form.supplier_display ? form.supplier_display.trim() : undefined,
    is_active: Boolean(form.is_active),
  };
  if (form.id) {
    return api.put(`/warehouse/suppliers/${form.id}`, payload, { auth: true });
  }
  return api.post("/warehouse/suppliers", payload, { auth: true });
}

export function deleteSupplier(supplierId) {
  return api.delete(`/warehouse/suppliers/${supplierId}`, { auth: true });
}

export function loadMaterialSerials({ search, material_code, bin_code, limit = 200 } = {}) {
  const params = new URLSearchParams();
  if (search) params.append("search", search);
  if (material_code) params.append("material_code", material_code);
  if (bin_code) params.append("bin_code", bin_code);
  if (limit) params.append("limit", limit);
  const queryStr = params.toString();
  return api.get(`/warehouse/serials${queryStr ? `?${queryStr}` : ""}`, { auth: true });
}

export function loadAdminUsers() {
  return api.get("/admin/users?limit=200", { auth: true });
}

export function loadAdminRoles() {
  return api.get("/admin/roles?limit=200", { auth: true });
}

export function loadRoleDetail(roleId) {
  return api.get(`/admin/roles/${roleId}`, { auth: true });
}

export function syncPermissionCatalog() {
  return api.post("/admin/permissions/sync", undefined, { auth: true });
}

export function loadPermissionCatalog() {
  return api.get("/admin/permissions/catalog", { auth: true });
}

export function saveUser(userForm) {
  const payload = {
    full_name: userForm.full_name.trim(),
    username: userForm.username.trim(),
    phone: userForm.phone.trim(),
    email: userForm.email.trim(),
    role_id: Number(userForm.role_id),
    ...(userForm.org_unit_id ? { org_unit_id: Number(userForm.org_unit_id) } : {}),
    ...(userForm.id ? { is_active: userForm.is_active } : {}),
  };

  if (userForm.id) {
    return api.patch(`/admin/users/${userForm.id}`, payload, { auth: true });
  }

  return api.post("/admin/users", payload, { auth: true });
}

export function resendWelcome(userId) {
  return api.post(`/admin/users/${userId}/resend-welcome`, undefined, {
    auth: true,
  });
}

export function saveRole(roleForm) {
  const payload = {
    name: roleForm.name.trim(),
    description: roleForm.description.trim() || null,
    permission_ids: roleForm.permission_ids,
    org_unit_ids: roleForm.org_unit_ids,
    warehouse_ids: roleForm.warehouse_ids,
  };

  if (roleForm.id) {
    return api.patch(`/admin/roles/${roleForm.id}`, payload, { auth: true });
  }

  return api.post("/admin/roles", payload, { auth: true });
}

export function saveAuthPolicy(authPolicy) {
  return api.put("/admin/settings/auth-policy", authPolicy, { auth: true });
}

export function savePasswordPolicy(passwordPolicy) {
  return api.put("/admin/settings/password-policy", passwordPolicy, {
    auth: true,
  });
}

export function saveSessionIdle(sessionIdle) {
  return api.put("/admin/settings/session-idle", sessionIdle, {
    auth: true,
  });
}

export function saveFinancialYear(financialYear) {
  return api.put("/admin/settings/financial-year", financialYear, {
    auth: true,
  });
}

export function saveWarehouseCodeSettings(warehouseCodeSettings) {
  return api.put("/admin/settings/warehouse-codes", warehouseCodeSettings, {
    auth: true,
  });
}

export function loadEmailDelivery() {
  return safeGet("/admin/settings/email-delivery", {
    delivery_enabled: false,
    smtp_host: "",
    smtp_port: 587,
    smtp_username: "",
    smtp_password: "",
    password_configured: false,
    smtp_use_tls: true,
    smtp_from_email: "",
    smtp_from_name: "",
  });
}

export function saveEmailDelivery(payload) {
  return api.put("/admin/settings/email-delivery", payload, { auth: true });
}

export function testEmailDelivery(to_email, config) {
  return api.post(
    "/admin/settings/email-delivery/test",
    { to_email, config },
    { auth: true },
  );
}

export function createPlant(plantForm) {
  return api.post(
    "/admin/org-units",
    {
      name: plantForm.name.trim(),
      code: plantForm.code.trim(),
      type: "PLANT",
      parent_id: null,
    },
    { auth: true },
  );
}

export function createWarehouse(warehouseForm) {
  const payload = {
    plant_id: Number(warehouseForm.plant_id),
    warehouse_code: (warehouseForm.warehouse_code || "").trim(),
    warehouse_name: (warehouseForm.warehouse_name || "").trim(),
    description: warehouseForm.description?.trim() || null,
    is_quality_inspection_enabled: Boolean(warehouseForm.is_quality_inspection_enabled),
    material_scan_mode: scanModeFromRfid(
      isScanModeRfid(warehouseForm.material_scan_mode, warehouseForm.is_rfid_enabled),
    ),
    bin_scan_mode: scanModeFromRfid(
      isScanModeRfid(warehouseForm.bin_scan_mode, warehouseForm.is_rfid_enabled),
    ),
  };

  return api.post("/admin/warehouses", payload, { auth: true });
}

export function createStorageLocation(storageLocationForm) {
  const payload = {
    warehouse_id: storageLocationForm.warehouse_id,
    storage_location_code: (storageLocationForm.storage_location_code || "").trim(),
    storage_location_name: (storageLocationForm.storage_location_name || "").trim(),
    description: storageLocationForm.description?.trim() || null,
  };

  return api.post("/admin/storage-locations", payload, { auth: true });
}

export function createRack(rackForm) {
  const payload = {
    storage_location_id: rackForm.storage_location_id,
    rack_code: (rackForm.rack_code || "").trim(),
    rack_name: (rackForm.rack_name || "").trim(),
    description: rackForm.description?.trim() || null,
  };

  return api.post("/admin/racks", payload, { auth: true });
}

export function generateRackWithBins(payload) {
  return api.post("/admin/racks/generate-with-bins", payload, { auth: true });
}

export function getWarehouseMapLayout(warehouseId) {
  return safeGet(`/admin/racks/layout/${warehouseId}`, { racks: {}, gridSettings: {} });
}

export function saveWarehouseMapLayout(warehouseId, layoutData) {
  return api.post(`/admin/racks/layout/${warehouseId}`, { layout_data: layoutData }, { auth: true });
}

export function createBin(binForm) {
  const payload = {
    storage_location_id: binForm.storage_location_id,
    rack_id: binForm.rack_id || null,
    bin_code: (binForm.bin_code || "").trim(),
    bin_name: (binForm.bin_name || "").trim(),
    description: binForm.description?.trim() || null,
  };

  return api.post("/admin/bins", payload, { auth: true });
}

export function createPurchaseOrder(purchaseOrderForm) {
  const payload = {
    po_number: (purchaseOrderForm.po_number || "").trim().toUpperCase(),
    po_date: purchaseOrderForm.po_date,
    plant_id: Number(purchaseOrderForm.plant_id),
    warehouse_id: purchaseOrderForm.warehouse_id || null,
    supplier_code: (purchaseOrderForm.supplier_code || "").trim().toUpperCase(),
    supplier_name: purchaseOrderForm.supplier_name?.trim() || null,
    remarks: purchaseOrderForm.remarks?.trim() || null,
    items: (purchaseOrderForm.items || [])
      .filter((item) => (item.material_code || "").trim() && (item.quantity || "").trim())
      .map((item) => ({
        material_code: (item.material_code || "").trim().toUpperCase(),
        material_name: item.material_name?.trim() || null,
        material_description: item.material_description?.trim() || null,
        base_uom: (item.base_uom || "").trim().toUpperCase() || null,
        material_group: (item.material_group || "").trim().toUpperCase() || null,
        is_batch_managed: item.is_batch_managed,
        is_serial_managed: item.is_serial_managed,
        quantity: item.quantity,
        uom: (item.uom || "").trim().toUpperCase(),
        item_text: item.item_text?.trim() || null,
      })),
  };

  return api.post("/admin/purchase-orders", payload, { auth: true });
}

// Master Setup Updates
export function updatePlant(id, plantForm) {
  return api.patch(
    `/admin/org-units/${id}`,
    {
      name: (plantForm.name || "").trim(),
      code: (plantForm.code || "").trim(),
    },
    { auth: true },
  );
}

export function deletePlant(id) {
  return api.delete(`/admin/org-units/${id}`, { auth: true });
}

export function updateWarehouse(id, warehouseForm) {
  const payload = {
    plant_id: Number(warehouseForm.plant_id),
    warehouse_code: (warehouseForm.warehouse_code || "").trim(),
    warehouse_name: (warehouseForm.warehouse_name || "").trim(),
    description: warehouseForm.description?.trim() || null,
  };
  if (warehouseForm.is_quality_inspection_enabled !== undefined) {
    payload.is_quality_inspection_enabled = Boolean(warehouseForm.is_quality_inspection_enabled);
  }
  if (warehouseForm.material_scan_mode !== undefined) {
    payload.material_scan_mode = scanModeFromRfid(
      isScanModeRfid(warehouseForm.material_scan_mode),
    );
  }
  if (warehouseForm.bin_scan_mode !== undefined) {
    payload.bin_scan_mode = scanModeFromRfid(
      isScanModeRfid(warehouseForm.bin_scan_mode),
    );
  }
  return api.patch(`/admin/warehouses/${id}`, payload, { auth: true });
}

export function setWarehouseQualityInspection(id, enabled) {
  return api.patch(`/admin/warehouses/${id}`, { is_quality_inspection_enabled: Boolean(enabled) }, { auth: true });
}

export function setWarehouseRfid(id, enabled) {
  const mode = scanModeFromRfid(enabled);
  return api.patch(
    `/admin/warehouses/${id}`,
    { material_scan_mode: mode, bin_scan_mode: mode },
    { auth: true },
  );
}

export function setWarehouseScanMode(id, field, enabled) {
  const key = field === "bin" ? "bin_scan_mode" : "material_scan_mode";
  return api.patch(
    `/admin/warehouses/${id}`,
    { [key]: scanModeFromRfid(enabled) },
    { auth: true },
  );
}

export function deleteWarehouse(id) {
  return api.delete(`/admin/warehouses/${id}`, { auth: true });
}

export function updateStorageLocation(id, storageLocationForm) {
  const payload = {
    warehouse_id: storageLocationForm.warehouse_id,
    storage_location_code: (storageLocationForm.storage_location_code || "").trim(),
    storage_location_name: (storageLocationForm.storage_location_name || "").trim(),
    description: storageLocationForm.description?.trim() || null,
  };
  return api.patch(`/admin/storage-locations/${id}`, payload, { auth: true });
}

export function deleteStorageLocation(id) {
  return api.delete(`/admin/storage-locations/${id}`, { auth: true });
}

export function updateRack(id, rackForm) {
  const payload = {
    storage_location_id: rackForm.storage_location_id,
    rack_code: (rackForm.rack_code || "").trim(),
    rack_name: (rackForm.rack_name || "").trim(),
    description: rackForm.description?.trim() || null,
  };
  return api.patch(`/admin/racks/${id}`, payload, { auth: true });
}

export function deleteRack(id) {
  return api.delete(`/admin/racks/${id}`, { auth: true });
}

export function updateBin(id, binForm) {
  const payload = {
    storage_location_id: binForm.storage_location_id,
    rack_id: binForm.rack_id || null,
    bin_code: (binForm.bin_code || "").trim(),
    bin_name: (binForm.bin_name || "").trim(),
    description: binForm.description?.trim() || null,
  };
  return api.patch(`/admin/bins/${id}`, payload, { auth: true });
}

export function deleteBin(id) {
  return api.delete(`/admin/bins/${id}`, { auth: true });
}
