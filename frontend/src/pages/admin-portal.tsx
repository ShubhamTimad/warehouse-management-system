import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/auth-context";
import {
  createBin,
  createPlant,
  createPurchaseOrder,
  createStorageLocation,
  createStorageType,
  createWarehouse,
  loadAdminMasterData,
  loadAdminPortalData,
  loadPermissionCatalog,
  loadAdminRoles,
  loadAdminUsers,
  loadRoleDetail,
  resendWelcome,
  saveAuthPolicy,
  saveFinancialYear,
  savePasswordPolicy,
  saveRole,
  saveSessionIdle,
  saveWarehouseCodeSettings,
  saveUser,
  syncPermissionCatalog,
} from "../features/admin/api/admin-portal-api";
import { AdminHeader } from "../features/admin/components/admin-header";
import { AdminSidebar } from "../features/admin/components/admin-sidebar";
import { MasterSetupSection } from "../features/admin/sections/master-setup-section";
import { OverviewSection } from "../features/admin/sections/overview-section";
import { PermissionsSection } from "../features/admin/sections/permissions-section";
import { RolesSection } from "../features/admin/sections/roles-section";
import { SettingsSection } from "../features/admin/sections/settings-section";
import { UsersSection } from "../features/admin/sections/users-section";
import {
  ADMIN_TABS,
  createPurchaseOrderFormState,
  EMPTY_BIN_FORM,
  EMPTY_PLANT_FORM,
  EMPTY_ROLE_FORM,
  EMPTY_STORAGE_LOCATION_FORM,
  EMPTY_STORAGE_TYPE_FORM,
  EMPTY_USER_FORM,
  EMPTY_WAREHOUSE_FORM,
  type AdminTab,
  type BinFormState,
  type FlashState,
  type PlantFormState,
  type PurchaseOrderFormState,
  type RoleFormState,
  type StorageLocationFormState,
  type StorageTypeFormState,
  type UserFormState,
  type WarehouseFormState,
} from "../features/admin/types";
import {
  flattenPermissionCatalog,
  renderAdminError,
} from "../features/admin/utils";
import type {
  AuthPolicyPublic,
  BinResponse,
  FinancialYearSettingsPublic,
  OrgUnitPublic,
  PasswordPolicyPublic,
  PermissionCatalogPublic,
  PurchaseOrderFormOptionsPublic,
  PurchaseOrderPublic,
  RoleDetail,
  RoleListItem,
  StorageLocationResponse,
  StorageTypeResponse,
  SessionIdleSettingsPublic,
  UserPublic,
  WarehouseResponse,
  WarehouseCodeSettingsPublic,
} from "../types/api";

export function AdminPortalPage() {
  const auth = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [flash, setFlash] = useState<FlashState>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);

  const [users, setUsers] = useState<UserPublic[]>([]);
  const [userForm, setUserForm] = useState<UserFormState>(EMPTY_USER_FORM);

  const [roles, setRoles] = useState<RoleListItem[]>([]);
  const [roleForm, setRoleForm] = useState<RoleFormState>(EMPTY_ROLE_FORM);

  const [permissionCatalog, setPermissionCatalog] = useState<PermissionCatalogPublic>({
    modules: [],
  });
  const [plants, setPlants] = useState<OrgUnitPublic[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [storageLocations, setStorageLocations] = useState<StorageLocationResponse[]>([]);
  const [storageTypes, setStorageTypes] = useState<StorageTypeResponse[]>([]);
  const [bins, setBins] = useState<BinResponse[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderPublic[]>([]);
  const [purchaseOrderFormOptions, setPurchaseOrderFormOptions] = useState<PurchaseOrderFormOptionsPublic>({
    plants: [],
    warehouses: [],
    suppliers: [],
    materials: [],
  });

  const [plantForm, setPlantForm] = useState<PlantFormState>(EMPTY_PLANT_FORM);
  const [warehouseForm, setWarehouseForm] = useState<WarehouseFormState>(EMPTY_WAREHOUSE_FORM);
  const [storageLocationForm, setStorageLocationForm] =
    useState<StorageLocationFormState>(EMPTY_STORAGE_LOCATION_FORM);
  const [storageTypeForm, setStorageTypeForm] = useState<StorageTypeFormState>(EMPTY_STORAGE_TYPE_FORM);
  const [binForm, setBinForm] = useState<BinFormState>(EMPTY_BIN_FORM);
  const [purchaseOrderForm, setPurchaseOrderForm] = useState<PurchaseOrderFormState>(createPurchaseOrderFormState());

  const [passwordPolicy, setPasswordPolicy] = useState<PasswordPolicyPublic>({
    min_length: 8,
    require_uppercase: false,
    require_lowercase: false,
    require_digit: false,
    require_special: false,
    max_age_days: 90,
  });
  const [authPolicy, setAuthPolicy] = useState<AuthPolicyPublic>({
    password_enabled: true,
    mfa_enabled: false,
    captcha_enabled: false,
    mfa_enforced: false,
  });
  const [sessionIdle, setSessionIdle] = useState<SessionIdleSettingsPublic>({
    idle_timeout_minutes: 10,
  });
  const [financialYear, setFinancialYear] = useState<FinancialYearSettingsPublic>({
    start_month: 4,
    start_day: 1,
    period_label: "",
    period_start: "",
    period_end: "",
  });
  const [warehouseCodeSettings, setWarehouseCodeSettings] = useState<WarehouseCodeSettingsPublic>({
    default_label_technology: "SCANNER_CODE",
    barcode_symbology: "CODE128",
    barcode_bar_width: 1.2,
    barcode_bar_height: 42,
    barcode_include_human_readable: true,
    qr_box_size: 8,
    qr_border: 4,
    qr_error_correction: "M",
    label_width_mm: 100,
    label_height_mm: 50,
    print_format: "BOTH",
    scanner_reprint_policy: "KEEP_SAME_CODE",
    rfid_reprint_policy: "REPLACE_WITH_NEW_CODE",
  });

  const permissionRows = useMemo(
    () => flattenPermissionCatalog(permissionCatalog.modules),
    [permissionCatalog.modules],
  );

  const sortedPlants = useMemo(
    () => [...plants].sort((left, right) => left.code.localeCompare(right.code)),
    [plants],
  );
  const sortedWarehouses = useMemo(
    () => [...warehouses].sort((left, right) => left.warehouse_code.localeCompare(right.warehouse_code)),
    [warehouses],
  );
  const sortedStorageLocations = useMemo(
    () =>
      [...storageLocations].sort((left, right) =>
        left.storage_location_code.localeCompare(right.storage_location_code),
      ),
    [storageLocations],
  );
  const sortedStorageTypes = useMemo(
    () => [...storageTypes].sort((left, right) => left.storage_type_code.localeCompare(right.storage_type_code)),
    [storageTypes],
  );
  const sortedBins = useMemo(
    () => [...bins].sort((left, right) => left.bin_code.localeCompare(right.bin_code)),
    [bins],
  );

  const plantsById = useMemo(() => new Map(plants.map((plant) => [plant.id, plant])), [plants]);
  const warehousesById = useMemo(
    () => new Map(warehouses.map((warehouse) => [warehouse.id, warehouse])),
    [warehouses],
  );
  const storageLocationsById = useMemo(
    () => new Map(storageLocations.map((storageLocation) => [storageLocation.id, storageLocation])),
    [storageLocations],
  );
  const storageTypesById = useMemo(
    () => new Map(storageTypes.map((storageType) => [storageType.id, storageType])),
    [storageTypes],
  );

  const storageLocationWarehouses = useMemo(
    () =>
      storageLocationForm.plant_id
        ? sortedWarehouses.filter((warehouse) => String(warehouse.plant_id) === storageLocationForm.plant_id)
        : sortedWarehouses,
    [sortedWarehouses, storageLocationForm.plant_id],
  );
  const storageTypeWarehouses = useMemo(
    () =>
      storageTypeForm.plant_id
        ? sortedWarehouses.filter((warehouse) => String(warehouse.plant_id) === storageTypeForm.plant_id)
        : sortedWarehouses,
    [sortedWarehouses, storageTypeForm.plant_id],
  );
  const binWarehouses = useMemo(
    () =>
      binForm.plant_id
        ? sortedWarehouses.filter((warehouse) => String(warehouse.plant_id) === binForm.plant_id)
        : sortedWarehouses,
    [sortedWarehouses, binForm.plant_id],
  );

  const storageLocationsForType = useMemo(
    () =>
      storageTypeForm.warehouse_id
        ? sortedStorageLocations.filter(
            (storageLocation) => storageLocation.warehouse_id === storageTypeForm.warehouse_id,
          )
        : sortedStorageLocations,
    [sortedStorageLocations, storageTypeForm.warehouse_id],
  );
  const storageLocationsForBin = useMemo(
    () =>
      binForm.warehouse_id
        ? sortedStorageLocations.filter((storageLocation) => storageLocation.warehouse_id === binForm.warehouse_id)
        : sortedStorageLocations,
    [sortedStorageLocations, binForm.warehouse_id],
  );
  const storageTypesForBin = useMemo(
    () =>
      binForm.storage_location_id
        ? sortedStorageTypes.filter((storageType) => storageType.storage_location_id === binForm.storage_location_id)
        : sortedStorageTypes,
    [sortedStorageTypes, binForm.storage_location_id],
  );

  useEffect(() => {
    void loadAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshMasterData() {
    const data = await loadAdminMasterData();
    setPlants(data.plants);
    setWarehouses(data.warehouses);
    setStorageLocations(data.storageLocations);
    setStorageTypes(data.storageTypes);
    setBins(data.bins);
    setPurchaseOrders(data.purchaseOrders);
    setPurchaseOrderFormOptions(data.purchaseOrderFormOptions);
  }

  async function loadAdminData() {
    setLoading(true);
    setFlash(null);

    try {
      const data = await loadAdminPortalData();
      setUsers(data.users);
      setRoles(data.roles);
      setPermissionCatalog(data.permissionCatalog);
      setPlants(data.plants);
      setWarehouses(data.warehouses);
      setStorageLocations(data.storageLocations);
      setStorageTypes(data.storageTypes);
      setBins(data.bins);
      setPurchaseOrders(data.purchaseOrders);
      setPurchaseOrderFormOptions(data.purchaseOrderFormOptions);
      setPasswordPolicy(data.passwordPolicy);
      setAuthPolicy(data.authPolicy);
      setSessionIdle(data.sessionIdle);
      setFinancialYear(data.financialYear);
      setWarehouseCodeSettings(data.warehouseCodeSettings);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to load the admin portal."),
      });
    } finally {
      setLoading(false);
    }
  }

  async function refreshUsers() {
    const response = await loadAdminUsers();
    setUsers(response);
  }

  async function refreshRoles() {
    const response = await loadAdminRoles();
    setRoles(response);
  }

  async function handleCreatePlant() {
    if (!plantForm.name.trim() || !plantForm.code.trim()) {
      setFlash({
        type: "error",
        text: "Plant name and plant code are required.",
      });
      return;
    }

    setWorking("create-plant");
    setFlash(null);

    try {
      await createPlant(plantForm);
      setPlantForm(EMPTY_PLANT_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Plant created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the plant."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateWarehouse() {
    if (!warehouseForm.plant_id || !warehouseForm.warehouse_code.trim() || !warehouseForm.warehouse_name.trim()) {
      setFlash({
        type: "error",
        text: "Plant, warehouse code, and warehouse name are required.",
      });
      return;
    }

    setWorking("create-warehouse");
    setFlash(null);

    try {
      await createWarehouse(warehouseForm);
      setWarehouseForm(EMPTY_WAREHOUSE_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Warehouse created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the warehouse."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateStorageLocation() {
    if (
      !storageLocationForm.warehouse_id ||
      !storageLocationForm.storage_location_code.trim() ||
      !storageLocationForm.storage_location_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Warehouse, storage location code, and storage location name are required.",
      });
      return;
    }

    setWorking("create-storage-location");
    setFlash(null);

    try {
      await createStorageLocation(storageLocationForm);
      setStorageLocationForm(EMPTY_STORAGE_LOCATION_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Storage location created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the storage location."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateStorageType() {
    if (
      !storageTypeForm.storage_location_id ||
      !storageTypeForm.storage_type_code.trim() ||
      !storageTypeForm.storage_type_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Storage location, storage type code, and storage type name are required.",
      });
      return;
    }

    setWorking("create-storage-type");
    setFlash(null);

    try {
      await createStorageType(storageTypeForm);
      setStorageTypeForm(EMPTY_STORAGE_TYPE_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Storage type created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the storage type."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateBin() {
    if (!binForm.storage_type_id || !binForm.bin_code.trim() || !binForm.bin_name.trim()) {
      setFlash({
        type: "error",
        text: "Storage type, destination bin code, and destination bin name are required.",
      });
      return;
    }

    setWorking("create-bin");
    setFlash(null);

    try {
      await createBin(binForm);
      setBinForm(EMPTY_BIN_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Destination bin created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the destination bin."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreatePurchaseOrder() {
    if (
      !purchaseOrderForm.po_number.trim() ||
      !purchaseOrderForm.po_date ||
      !purchaseOrderForm.plant_id ||
      !purchaseOrderForm.supplier_code.trim()
    ) {
      setFlash({
        type: "error",
        text: "PO number, PO date, plant, and supplier code are required.",
      });
      return;
    }

    if (!purchaseOrderForm.items.some((item) => item.material_code.trim() && item.quantity.trim())) {
      setFlash({
        type: "error",
        text: "Add at least one PO line with material code and quantity.",
      });
      return;
    }

    setWorking("create-purchase-order");
    setFlash(null);

    try {
      await createPurchaseOrder(purchaseOrderForm);
      setPurchaseOrderForm(createPurchaseOrderFormState());
      await refreshMasterData();
      setFlash({ type: "success", text: "Purchase order created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the purchase order."),
      });
    } finally {
      setWorking(null);
    }
  }

  function pickUser(user: UserPublic) {
    setActiveTab("users");
    setUserForm({
      id: user.id,
      full_name: user.full_name,
      username: user.username,
      phone: user.phone ?? "",
      email: user.email ?? "",
      role_id: user.role ? String(user.role.id) : "",
      org_unit_id: user.org_unit ? String(user.org_unit.id) : "",
      is_active: user.is_active,
    });
  }

  async function pickRole(roleId: number) {
    setWorking(`role-${roleId}`);
    setFlash(null);

    try {
      const detail = await loadRoleDetail(roleId);
      setRoleForm({
        id: detail.id,
        name: detail.name,
        description: detail.description ?? "",
        permission_ids: detail.permissions.map((permission) => permission.id),
        org_unit_ids: detail.org_units.map((orgUnit) => orgUnit.id),
      });
      setActiveTab("roles");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to load role details."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveUser() {
    if (!userForm.role_id || !userForm.org_unit_id) {
      setFlash({
        type: "error",
        text: "Role and plant are required to save a user.",
      });
      return;
    }

    setWorking("save-user");
    setFlash(null);

    try {
      const isEdit = Boolean(userForm.id);
      await saveUser(userForm);
      setFlash({ type: "success", text: isEdit ? "User updated." : "User created." });
      if (!isEdit) {
        setUserForm(EMPTY_USER_FORM);
      }
      await refreshUsers();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save the user."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleResendWelcome() {
    if (!userForm.id) {
      return;
    }

    setWorking("resend-welcome");
    setFlash(null);

    try {
      await resendWelcome(userForm.id);
      setFlash({
        type: "success",
        text: "Welcome email resent.",
      });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to resend the welcome email."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveRole() {
    setWorking("save-role");
    setFlash(null);

    try {
      const isEdit = Boolean(roleForm.id);
      await saveRole(roleForm);
      setFlash({ type: "success", text: isEdit ? "Role updated." : "Role created." });
      if (!isEdit) {
        setRoleForm(EMPTY_ROLE_FORM);
      }
      await refreshRoles();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save the role."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSyncPermissions() {
    setWorking("sync-permissions");
    setFlash(null);

    try {
      await syncPermissionCatalog();
      const refreshed = await loadPermissionCatalog();
      setPermissionCatalog(refreshed);
      setFlash({
        type: "success",
        text: "Permission catalog synchronized.",
      });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to sync permissions."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSavePasswordPolicy() {
    setWorking("save-password-policy");
    setFlash(null);

    try {
      const result = await savePasswordPolicy(passwordPolicy);
      setPasswordPolicy(result);
      setFlash({ type: "success", text: "Password policy updated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save the password policy."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveAuthPolicy() {
    setWorking("save-auth-policy");
    setFlash(null);

    try {
      const result = await saveAuthPolicy(authPolicy);
      setAuthPolicy(result);
      setFlash({ type: "success", text: "Auth policy updated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save the auth policy."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveSessionIdle() {
    setWorking("save-session-idle");
    setFlash(null);

    try {
      const result = await saveSessionIdle(sessionIdle);
      setSessionIdle(result);
      setFlash({ type: "success", text: "Session timeout updated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save session timeout."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveFinancialYear() {
    setWorking("save-financial-year");
    setFlash(null);

    try {
      const result = await saveFinancialYear(financialYear);
      setFinancialYear(result);
      setFlash({ type: "success", text: "Financial year updated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save financial year."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveWarehouseCodeSettings() {
    setWorking("save-warehouse-code-settings");
    setFlash(null);

    try {
      const result = await saveWarehouseCodeSettings(warehouseCodeSettings);
      setWarehouseCodeSettings(result);
      setFlash({ type: "success", text: "Warehouse barcode and QR settings updated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save warehouse barcode and QR settings."),
      });
    } finally {
      setWorking(null);
    }
  }

  if (loading) {
    return (
      <main className="screen-center">
        <div className="loading-panel">
          <span className="dot-pulse" />
          <p>Loading admin control panel...</p>
        </div>
      </main>
    );
  }

  const activeTabMeta = ADMIN_TABS.find((tab) => tab.key === activeTab) ?? ADMIN_TABS[0];

  return (
    <main className="workspace-web-shell">
      <div className="shell-layout workspace-shell-layout">
        <AdminSidebar
          activeTab={activeTab}
          tabs={ADMIN_TABS}
          canOpenWorkspace={auth.canOpenWorkspace}
          userName={auth.user?.full_name ?? "Admin user"}
          userRole={auth.user?.role ?? "Administrator"}
          userContact={auth.user?.email ?? auth.user?.phone ?? "Signed in"}
          onSelectTab={setActiveTab}
          onRefresh={() => void loadAdminData()}
          onLogout={() => auth.logout()}
        />

        <section className="shell-content workspace-content-shell">
          <AdminHeader
            title={activeTabMeta.title}
            areaCount={ADMIN_TABS.length}
            userName={auth.user?.full_name ?? "Admin user"}
            userRole={auth.user?.role ?? "Administrator"}
          />

          {flash ? (
            <div className={flash.type === "error" ? "form-error" : "inline-note"}>{flash.text}</div>
          ) : null}

          {activeTab === "overview" ? (
            <OverviewSection
              usersCount={users.length}
              rolesCount={roles.length}
              permissionCatalog={permissionCatalog}
              plantsCount={plants.length}
              authPolicy={authPolicy}
              sessionIdle={sessionIdle}
            />
          ) : null}

          {activeTab === "masters" ? (
            <MasterSetupSection
              working={working}
              plants={plants}
              warehouses={warehouses}
              storageLocations={storageLocations}
              storageTypes={storageTypes}
              bins={bins}
              purchaseOrders={purchaseOrders}
              purchaseOrderFormOptions={purchaseOrderFormOptions}
              sortedPlants={sortedPlants}
              sortedWarehouses={sortedWarehouses}
              sortedStorageLocations={sortedStorageLocations}
              sortedStorageTypes={sortedStorageTypes}
              sortedBins={sortedBins}
              plantsById={plantsById}
              warehousesById={warehousesById}
              storageLocationsById={storageLocationsById}
              storageTypesById={storageTypesById}
              storageLocationWarehouses={storageLocationWarehouses}
              storageTypeWarehouses={storageTypeWarehouses}
              binWarehouses={binWarehouses}
              storageLocationsForType={storageLocationsForType}
              storageLocationsForBin={storageLocationsForBin}
              storageTypesForBin={storageTypesForBin}
              plantForm={plantForm}
              warehouseForm={warehouseForm}
              storageLocationForm={storageLocationForm}
              storageTypeForm={storageTypeForm}
              binForm={binForm}
              purchaseOrderForm={purchaseOrderForm}
              emptyPlantForm={EMPTY_PLANT_FORM}
              emptyWarehouseForm={EMPTY_WAREHOUSE_FORM}
              emptyStorageLocationForm={EMPTY_STORAGE_LOCATION_FORM}
              emptyStorageTypeForm={EMPTY_STORAGE_TYPE_FORM}
              emptyBinForm={EMPTY_BIN_FORM}
              setPlantForm={setPlantForm}
              setWarehouseForm={setWarehouseForm}
              setStorageLocationForm={setStorageLocationForm}
              setStorageTypeForm={setStorageTypeForm}
              setBinForm={setBinForm}
              setPurchaseOrderForm={setPurchaseOrderForm}
              onCreatePlant={() => void handleCreatePlant()}
              onCreateWarehouse={() => void handleCreateWarehouse()}
              onCreateStorageLocation={() => void handleCreateStorageLocation()}
              onCreateStorageType={() => void handleCreateStorageType()}
              onCreateBin={() => void handleCreateBin()}
              onCreatePurchaseOrder={() => void handleCreatePurchaseOrder()}
              onResetPurchaseOrderForm={() => setPurchaseOrderForm(createPurchaseOrderFormState())}
            />
          ) : null}

          {activeTab === "users" ? (
            <UsersSection
              working={working}
              users={users}
              roles={roles}
              plants={plants}
              userForm={userForm}
              emptyUserForm={EMPTY_USER_FORM}
              setUserForm={setUserForm}
              onPickUser={pickUser}
              onSaveUser={() => void handleSaveUser()}
              onResendWelcome={() => void handleResendWelcome()}
            />
          ) : null}

          {activeTab === "roles" ? (
            <RolesSection
              working={working}
              roles={roles}
              plants={plants}
              permissionCatalog={permissionCatalog}
              roleForm={roleForm}
              emptyRoleForm={EMPTY_ROLE_FORM}
              setRoleForm={setRoleForm}
              onPickRole={(roleId) => void pickRole(roleId)}
              onSaveRole={() => void handleSaveRole()}
            />
          ) : null}

          {activeTab === "permissions" ? (
            <PermissionsSection
              working={working}
              permissionRows={permissionRows}
              onSyncPermissions={() => void handleSyncPermissions()}
            />
          ) : null}

          {activeTab === "settings" ? (
            <SettingsSection
              working={working}
              authPolicy={authPolicy}
              passwordPolicy={passwordPolicy}
              sessionIdle={sessionIdle}
              financialYear={financialYear}
              warehouseCodeSettings={warehouseCodeSettings}
              setAuthPolicy={setAuthPolicy}
              setPasswordPolicy={setPasswordPolicy}
              setSessionIdle={setSessionIdle}
              setFinancialYear={setFinancialYear}
              setWarehouseCodeSettings={setWarehouseCodeSettings}
              onSaveAuthPolicy={() => void handleSaveAuthPolicy()}
              onSavePasswordPolicy={() => void handleSavePasswordPolicy()}
              onSaveSessionIdle={() => void handleSaveSessionIdle()}
              onSaveFinancialYear={() => void handleSaveFinancialYear()}
              onSaveWarehouseCodeSettings={() => void handleSaveWarehouseCodeSettings()}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}
