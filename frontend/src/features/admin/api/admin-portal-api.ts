import { api } from "../../../lib/api";
import type {
  AuthPolicyPublic,
  BinCreateRequest,
  BinListResponse,
  FinancialYearSettingsPublic,
  InventoryQuantPublic,
  MaterialPublic,
  OrgUnitPublic,
  PasswordPolicyPublic,
  PermissionCatalogPublic,
  PurchaseOrderFormOptionsPublic,
  PurchaseOrderListResponse,
  RoleDetail,
  RoleListItem,
  SessionIdleSettingsPublic,
  StorageLocationCreateRequest,
  StorageLocationListResponse,
  StorageTypeCreateRequest,
  StorageTypeListResponse,
  UserPublic,
  WarehouseCreateRequest,
  WarehouseCodeSettingsPublic,
  WarehouseListResponse,
} from "../../../types/api";
import type {
  BinFormState,
  MaterialFormState,
  PlantFormState,
  PurchaseOrderFormState,
  RoleFormState,
  StorageLocationFormState,
  StorageTypeFormState,
  UserFormState,
  WarehouseFormState,
} from "../types";

export {
  createMaterial,
  loadAllInventoryQuants,
  loadMaterialGoodsReceiptHistory,
  loadMaterialInventoryQuants,
  loadMaterialMovementHistory,
  loadMaterials,
  updateMaterial,
} from "../../materials/material-api";

export interface AdminMasterData {
  plants: OrgUnitPublic[];
  warehouses: WarehouseListResponse["items"];
  storageLocations: StorageLocationListResponse["items"];
  storageTypes: StorageTypeListResponse["items"];
  bins: BinListResponse["items"];
  purchaseOrders: PurchaseOrderListResponse["items"];
  purchaseOrderFormOptions: PurchaseOrderFormOptionsPublic;
}

export interface AdminPortalData extends AdminMasterData {
  users: UserPublic[];
  roles: RoleListItem[];
  permissionCatalog: PermissionCatalogPublic;
  passwordPolicy: PasswordPolicyPublic;
  authPolicy: AuthPolicyPublic;
  sessionIdle: SessionIdleSettingsPublic;
  financialYear: FinancialYearSettingsPublic;
  warehouseCodeSettings: WarehouseCodeSettingsPublic;
}

export async function loadAdminPortalData(): Promise<AdminPortalData> {
  const [
    users,
    roles,
    permissionCatalog,
    plants,
    warehouses,
    storageLocations,
    storageTypes,
    bins,
    purchaseOrders,
    purchaseOrderFormOptions,
    passwordPolicy,
    authPolicy,
    sessionIdle,
    financialYear,
    warehouseCodeSettings,
  ] = await Promise.all([
    api.get<UserPublic[]>("/admin/users", { auth: true }),
    api.get<RoleListItem[]>("/admin/roles", { auth: true }),
    api.get<PermissionCatalogPublic>("/admin/permissions/catalog", { auth: true }),
    api.get<OrgUnitPublic[]>("/admin/org-units?type=PLANT", { auth: true }),
    api.get<WarehouseListResponse>("/admin/warehouses?limit=200", { auth: true }),
    api.get<StorageLocationListResponse>("/admin/storage-locations?limit=200", { auth: true }),
    api.get<StorageTypeListResponse>("/admin/storage-types?limit=200", { auth: true }),
    api.get<BinListResponse>("/admin/bins?limit=200", { auth: true }),
    api.get<PurchaseOrderListResponse>("/admin/purchase-orders?limit=200", { auth: true }),
    api.get<PurchaseOrderFormOptionsPublic>("/admin/purchase-orders/form-options", { auth: true }),
    api.get<PasswordPolicyPublic>("/admin/settings/password-policy", { auth: true }),
    api.get<AuthPolicyPublic>("/admin/settings/auth-policy", { auth: true }),
    api.get<SessionIdleSettingsPublic>("/admin/settings/session-idle", { auth: true }),
    api.get<FinancialYearSettingsPublic>("/admin/settings/financial-year", { auth: true }),
    api.get<WarehouseCodeSettingsPublic>("/admin/settings/warehouse-codes", { auth: true }),
  ]);

  return {
    users,
    roles,
    permissionCatalog,
    plants,
    warehouses: warehouses.items,
    storageLocations: storageLocations.items,
    storageTypes: storageTypes.items,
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

export async function loadAdminMasterData(): Promise<AdminMasterData> {
  const [plants, warehouses, storageLocations, storageTypes, bins, purchaseOrders, purchaseOrderFormOptions] = await Promise.all([
    api.get<OrgUnitPublic[]>("/admin/org-units?type=PLANT", { auth: true }),
    api.get<WarehouseListResponse>("/admin/warehouses?limit=200", { auth: true }),
    api.get<StorageLocationListResponse>("/admin/storage-locations?limit=200", { auth: true }),
    api.get<StorageTypeListResponse>("/admin/storage-types?limit=200", { auth: true }),
    api.get<BinListResponse>("/admin/bins?limit=200", { auth: true }),
    api.get<PurchaseOrderListResponse>("/admin/purchase-orders?limit=200", { auth: true }),
    api.get<PurchaseOrderFormOptionsPublic>("/admin/purchase-orders/form-options", { auth: true }),
  ]);

  return {
    plants,
    warehouses: warehouses.items,
    storageLocations: storageLocations.items,
    storageTypes: storageTypes.items,
    bins: bins.items,
    purchaseOrders: purchaseOrders.items,
    purchaseOrderFormOptions,
  };
}

export function loadAdminUsers() {
  return api.get<UserPublic[]>("/admin/users", { auth: true });
}

export function loadAdminRoles() {
  return api.get<RoleListItem[]>("/admin/roles", { auth: true });
}

export function loadRoleDetail(roleId: number) {
  return api.get<RoleDetail>(`/admin/roles/${roleId}`, { auth: true });
}

export function syncPermissionCatalog() {
  return api.post("/admin/permissions/sync", undefined, { auth: true });
}

export function loadPermissionCatalog() {
  return api.get<PermissionCatalogPublic>("/admin/permissions/catalog", { auth: true });
}

export function saveUser(userForm: UserFormState) {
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

export function resendWelcome(userId: number) {
  return api.post(`/admin/users/${userId}/resend-welcome`, undefined, { auth: true });
}

export function saveRole(roleForm: RoleFormState) {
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

export function saveAuthPolicy(authPolicy: AuthPolicyPublic) {
  return api.put<AuthPolicyPublic>("/admin/settings/auth-policy", authPolicy, { auth: true });
}

export function savePasswordPolicy(passwordPolicy: PasswordPolicyPublic) {
  return api.put<PasswordPolicyPublic>("/admin/settings/password-policy", passwordPolicy, {
    auth: true,
  });
}

export function saveSessionIdle(sessionIdle: SessionIdleSettingsPublic) {
  return api.put<SessionIdleSettingsPublic>("/admin/settings/session-idle", sessionIdle, {
    auth: true,
  });
}

export function saveFinancialYear(financialYear: FinancialYearSettingsPublic) {
  return api.put<FinancialYearSettingsPublic>("/admin/settings/financial-year", financialYear, {
    auth: true,
  });
}

export function saveWarehouseCodeSettings(warehouseCodeSettings: WarehouseCodeSettingsPublic) {
  return api.put<WarehouseCodeSettingsPublic>("/admin/settings/warehouse-codes", warehouseCodeSettings, {
    auth: true,
  });
}

export function createPlant(plantForm: PlantFormState) {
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

export function createWarehouse(warehouseForm: WarehouseFormState) {
  const payload: WarehouseCreateRequest = {
    plant_id: Number(warehouseForm.plant_id),
    warehouse_code: warehouseForm.warehouse_code.trim(),
    warehouse_name: warehouseForm.warehouse_name.trim(),
    description: warehouseForm.description.trim() || null,
  };

  return api.post("/admin/warehouses", payload, { auth: true });
}

export function createStorageLocation(storageLocationForm: StorageLocationFormState) {
  const payload: StorageLocationCreateRequest = {
    warehouse_id: storageLocationForm.warehouse_id,
    storage_location_code: storageLocationForm.storage_location_code.trim(),
    storage_location_name: storageLocationForm.storage_location_name.trim(),
    description: storageLocationForm.description.trim() || null,
  };

  return api.post("/admin/storage-locations", payload, { auth: true });
}

export function createStorageType(storageTypeForm: StorageTypeFormState) {
  const payload: StorageTypeCreateRequest = {
    storage_location_id: storageTypeForm.storage_location_id,
    storage_type_code: storageTypeForm.storage_type_code.trim(),
    storage_type_name: storageTypeForm.storage_type_name.trim(),
    description: storageTypeForm.description.trim() || null,
  };

  return api.post("/admin/storage-types", payload, { auth: true });
}

export function createBin(binForm: BinFormState) {
  const payload: BinCreateRequest = {
    storage_type_id: binForm.storage_type_id,
    bin_code: binForm.bin_code.trim(),
    bin_name: binForm.bin_name.trim(),
    description: binForm.description.trim() || null,
  };

  return api.post("/admin/bins", payload, { auth: true });
}

export function createPurchaseOrder(purchaseOrderForm: PurchaseOrderFormState) {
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
