import { ApiError, api } from "../../../lib/api";

export {
  createMaterial,
  loadAllInventoryQuants,
  loadMaterialGoodsReceiptHistory,
  loadMaterialInventoryQuants,
  loadMaterialMovementHistory,
  loadMaterials,
  updateMaterial,
} from "../../materials/material-api";

function emptyListResponse(limit = 200) {
  return {
    items: [],
    total: 0,
    skip: 0,
    limit,
  };
}

async function getOptionalList(path, options, fallback = emptyListResponse()) {
  try {
    return await api.get(path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return fallback;
    }
    throw error;
  }
}

export async function loadAdminPortalData() {
  const [
    users,
    roles,
    permissionCatalog,
    plants,
    warehouses,
    storageLocations,
    storageTypes,
    stations,
    racks,
    levels,
    bins,
    purchaseOrders,
    purchaseOrderFormOptions,
    passwordPolicy,
    authPolicy,
    sessionIdle,
    financialYear,
    warehouseCodeSettings,
  ] = await Promise.all([
    api.get("/admin/users", { auth: true }),
    api.get("/admin/roles", { auth: true }),
    api.get("/admin/permissions/catalog", { auth: true }),
    api.get("/admin/org-units?type=PLANT", { auth: true }),
    api.get("/admin/warehouses?limit=200", { auth: true }),
    api.get("/admin/storage-locations?limit=200", { auth: true }),
    getOptionalList("/admin/storage-types?limit=200", { auth: true }),
    api.get("/admin/stations?limit=200", { auth: true }),
    api.get("/admin/racks?limit=200", { auth: true }),
    api.get("/admin/levels?limit=200", { auth: true }),
    api.get("/admin/bins?limit=200", { auth: true }),
    api.get("/admin/purchase-orders?limit=200", { auth: true }),
    api.get("/admin/purchase-orders/form-options", { auth: true }),
    api.get("/admin/settings/password-policy", { auth: true }),
    api.get("/admin/settings/auth-policy", { auth: true }),
    api.get("/admin/settings/session-idle", { auth: true }),
    api.get("/admin/settings/financial-year", { auth: true }),
    api.get("/admin/settings/warehouse-codes", { auth: true }),
  ]);

  return {
    users,
    roles,
    permissionCatalog,
    plants,
    warehouses: warehouses.items,
    storageLocations: storageLocations.items,
    storageTypes: storageTypes.items,
    stations: stations.items,
    racks: racks.items,
    levels: levels.items,
    bins: bins.items,
    purchaseOrders: purchaseOrders.items,
    purchaseOrderFormOptions,
    passwordPolicy,
    authPolicy,
    sessionIdle,
    financialYear,
    warehouseCodeSettings,
  };
}

export async function loadAdminMasterData() {
  const [
    plants,
    warehouses,
    storageLocations,
    storageTypes,
    stations,
    racks,
    levels,
    bins,
    purchaseOrders,
    purchaseOrderFormOptions,
  ] = await Promise.all([
    api.get("/admin/org-units?type=PLANT", { auth: true }),
    api.get("/admin/warehouses?limit=200", { auth: true }),
    api.get("/admin/storage-locations?limit=200", { auth: true }),
    getOptionalList("/admin/storage-types?limit=200", { auth: true }),
    api.get("/admin/stations?limit=200", { auth: true }),
    api.get("/admin/racks?limit=200", { auth: true }),
    api.get("/admin/levels?limit=200", { auth: true }),
    api.get("/admin/bins?limit=200", { auth: true }),
    api.get("/admin/purchase-orders?limit=200", { auth: true }),
    api.get("/admin/purchase-orders/form-options", { auth: true }),
  ]);

  return {
    plants,
    warehouses: warehouses.items,
    storageLocations: storageLocations.items,
    storageTypes: storageTypes.items,
    stations: stations.items,
    racks: racks.items,
    levels: levels.items,
    bins: bins.items,
    purchaseOrders: purchaseOrders.items,
    purchaseOrderFormOptions,
  };
}

export function loadAdminUsers() {
  return api.get("/admin/users", { auth: true });
}

export function loadAdminRoles() {
  return api.get("/admin/roles", { auth: true });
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
    org_unit_id: Number(userForm.org_unit_id),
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
    warehouse_code: warehouseForm.warehouse_code.trim(),
    warehouse_name: warehouseForm.warehouse_name.trim(),
    description: warehouseForm.description.trim() || null,
  };

  return api.post("/admin/warehouses", payload, { auth: true });
}

export function createStorageLocation(storageLocationForm) {
  const payload = {
    warehouse_id: storageLocationForm.warehouse_id,
    storage_location_code: storageLocationForm.storage_location_code.trim(),
    storage_location_name: storageLocationForm.storage_location_name.trim(),
    description: storageLocationForm.description.trim() || null,
  };

  return api.post("/admin/storage-locations", payload, { auth: true });
}

export function createStorageType(storageTypeForm) {
  const payload = {
    storage_location_id: storageTypeForm.storage_location_id,
    storage_type_code: storageTypeForm.storage_type_code.trim(),
    storage_type_name: storageTypeForm.storage_type_name.trim(),
    description: storageTypeForm.description.trim() || null,
  };

  return api.post("/admin/storage-types", payload, { auth: true });
}

export function createBin(binForm) {
  const payload = {
    level_id: binForm.level_id,
    bin_code: binForm.bin_code.trim(),
    bin_name: binForm.bin_name.trim(),
    description: binForm.description.trim() || null,
  };

  return api.post("/admin/bins", payload, { auth: true });
}

export function createStation(stationForm) {
  const payload = {
    storage_location_id: stationForm.storage_location_id,
    station_code: stationForm.station_code.trim(),
    station_name: stationForm.station_name.trim(),
    description: stationForm.description.trim() || null,
  };

  return api.post("/admin/stations", payload, { auth: true });
}

export function createRack(rackForm) {
  const payload = {
    station_id: rackForm.station_id,
    rack_code: rackForm.rack_code.trim(),
    rack_name: rackForm.rack_name.trim(),
    description: rackForm.description.trim() || null,
  };

  return api.post("/admin/racks", payload, { auth: true });
}

export function createLevel(levelForm) {
  const payload = {
    rack_id: levelForm.rack_id,
    level_code: levelForm.level_code.trim(),
    level_name: levelForm.level_name.trim(),
    description: levelForm.description.trim() || null,
  };

  return api.post("/admin/levels", payload, { auth: true });
}

export function createPurchaseOrder(purchaseOrderForm) {
  const payload = {
    po_number: purchaseOrderForm.po_number.trim().toUpperCase(),
    po_date: purchaseOrderForm.po_date,
    plant_id: Number(purchaseOrderForm.plant_id),
    warehouse_id: purchaseOrderForm.warehouse_id || null,
    supplier_code: purchaseOrderForm.supplier_code.trim().toUpperCase(),
    supplier_name: purchaseOrderForm.supplier_name.trim() || null,
    remarks: purchaseOrderForm.remarks.trim() || null,
    items: purchaseOrderForm.items
      .filter((item) => item.material_code.trim() && item.quantity.trim())
      .map((item) => ({
        material_code: item.material_code.trim().toUpperCase(),
        material_name: item.material_name.trim() || null,
        material_description: item.material_description.trim() || null,
        base_uom: item.base_uom.trim().toUpperCase() || null,
        material_group: item.material_group.trim().toUpperCase() || null,
        is_batch_managed: item.is_batch_managed,
        is_serial_managed: item.is_serial_managed,
        quantity: item.quantity,
        uom: item.uom.trim().toUpperCase(),
        item_text: item.item_text.trim() || null,
      })),
  };

  return api.post("/admin/purchase-orders", payload, { auth: true });
}
