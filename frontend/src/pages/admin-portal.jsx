import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Mail, Network, ShieldCheck } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { WmsAdminLayout } from "@/components/layout/wms-admin-layout";
import { AdminPageLoading } from "@/features/admin/components/admin-page-loading";
import {
  WorkspaceTabs,
  WorkspaceTabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/layout/list-page-ui";
import { useAuth } from "@/context/auth-context";
import {
  createBin,
  createMaterial,
  createPlant,
  createStorageLocation,
  createRack,
  createWarehouse,
  updatePlant,
  updateWarehouse,
  updateStorageLocation,
  updateRack,
  updateBin,
  deletePlant,
  deleteWarehouse,
  deleteStorageLocation,
  deleteRack,
  deleteBin,
  loadAdminMasterData,
  loadAdminPortalData,
  loadBinsForWarehouse,
  loadAllInventoryQuants,
  loadMaterialDetail,
  loadMaterialGoodsReceiptHistory,
  loadMaterialMovementHistory,
  loadMaterialInventoryQuants,
  loadMaterials,
  loadPermissionCatalog,
  loadAdminRoles,
  loadAdminUsers,
  loadRoleDetail,
  resendWelcome,
  saveAuthPolicy,
  saveFinancialYear,
  updateMaterial,
  savePasswordPolicy,
  saveRole,
  saveSessionIdle,
  saveWarehouseCodeSettings,
  setWarehouseQualityInspection,
  setWarehouseScanMode,
  saveUser,
  saveSupplier,
  deleteSupplier,
  syncPermissionCatalog,
} from "../features/admin/api/admin-portal-api";
import { MasterSetupSection } from "../features/admin/sections/master-setup-section";
import { MaterialMasterSection } from "../features/admin/sections/material-master-section";
import { MaterialSerialsSection } from "../features/admin/sections/material-serials-section";
import { OverviewSection } from "../features/admin/sections/overview-section";
import { PermissionsSection } from "../features/admin/sections/permissions-section";
import { RolesSection } from "../features/admin/sections/roles-section";
import { SettingsSection } from "../features/admin/sections/settings-section";
import { EmailSettingsSection } from "../features/admin/sections/email-settings-section";
import { IntegrationSection } from "../features/admin/sections/integration-section";
import { UsersSection } from "../features/admin/sections/users-section";
import { downloadXlsx } from "@/utils/excel-export";
import {
  EMPTY_BIN_FORM,
  EMPTY_MATERIAL_FORM,
  EMPTY_PLANT_FORM,
  EMPTY_RACK_FORM,
  EMPTY_ROLE_FORM,
  EMPTY_STORAGE_LOCATION_FORM,
  EMPTY_SUPPLIER_FORM,
  EMPTY_USER_FORM,
  EMPTY_WAREHOUSE_FORM,
} from "../features/admin/types";
import {
  flattenPermissionCatalog,
  renderAdminError,
} from "../features/admin/utils";
import { canAccessAdminTab, isAdminTab } from "@/lib/admin-nav";

export function AdminPortalPage({
  embedded = false,
  forcedTab,
  entryResetSignal = 0,
} = {}) {
  const auth = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    embedded && forcedTab
      ? forcedTab
      : isAdminTab(tabParam)
        ? tabParam
        : "overview",
  );
  const [flash, setFlash] = useState(null);
  const [loading, setLoading] = useState(true);
  const adminLoadVersion = useRef(0);
  const settingsOnly = activeTab === "settings";
  const [working, setWorking] = useState(null);

  const [users, setUsers] = useState([]);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);

  const [roles, setRoles] = useState([]);
  const [roleForm, setRoleForm] = useState(EMPTY_ROLE_FORM);

  const [permissionCatalog, setPermissionCatalog] = useState({
    modules: [],
  });
  const [plants, setPlants] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [storageLocations, setStorageLocations] = useState([]);
  const [racks, setRacks] = useState([]);
  const [bins, setBins] = useState([]);
  const [binWarehouseFilter, setBinWarehouseFilter] = useState("");
  const [binFilterLoading, setBinFilterLoading] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [inventoryQuants, setInventoryQuants] = useState([]);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [selectedMaterialQuants, setSelectedMaterialQuants] = useState([]);
  const [selectedMaterialGoodsReceipts, setSelectedMaterialGoodsReceipts] =
    useState([]);
  const [selectedMaterialMovementHistory, setSelectedMaterialMovementHistory] =
    useState(null);
  const [materialDetailLoading, setMaterialDetailLoading] = useState(false);
  const [materialGoodsReceiptsLoading, setMaterialGoodsReceiptsLoading] =
    useState(false);
  const [materialMovementHistoryLoading, setMaterialMovementHistoryLoading] =
    useState(false);

  const [plantForm, setPlantForm] = useState(EMPTY_PLANT_FORM);
  const [warehouseForm, setWarehouseForm] = useState(EMPTY_WAREHOUSE_FORM);
  const [storageLocationForm, setStorageLocationForm] = useState(
    EMPTY_STORAGE_LOCATION_FORM,
  );
  const [rackForm, setRackForm] = useState(EMPTY_RACK_FORM);
  const [binForm, setBinForm] = useState(EMPTY_BIN_FORM);
  const [supplierForm, setSupplierForm] = useState(EMPTY_SUPPLIER_FORM);
  const [materialForm, setMaterialForm] = useState(EMPTY_MATERIAL_FORM);
  const [tabResetKeys, setTabResetKeys] = useState({});
  const [masterFormMode, setMasterFormMode] = useState("create");
  const [editingEntityId, setEditingEntityId] = useState(null);

  const [passwordPolicy, setPasswordPolicy] = useState({
    min_length: 8,
    require_uppercase: false,
    require_lowercase: false,
    require_digit: false,
    require_special: false,
    max_age_days: 90,
  });
  const [authPolicy, setAuthPolicy] = useState({
    password_enabled: true,
    mfa_enabled: false,
    captcha_enabled: false,
    mfa_enforced: false,
  });
  const [sessionIdle, setSessionIdle] = useState({
    idle_timeout_minutes: 10,
  });
  const [financialYear, setFinancialYear] = useState({
    start_month: 4,
    start_day: 1,
    period_label: "",
    period_start: "",
    period_end: "",
  });
  const [warehouseCodeSettings, setWarehouseCodeSettings] = useState({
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
  const [settingsSubTab, setSettingsSubTab] = useState(
    searchParams.get("subtab") || "integration",
  );

  const visibleAdminTabs = useMemo(
    () =>
      [
        "overview",
        "masters",
        "materials",
        "material-serials",
        "users",
        "roles",
        "permissions",
        "settings",
        "integration",
      ].filter((tab) =>
        canAccessAdminTab(
          auth.permissions,
          auth.user?.is_superuser ?? false,
          tab,
        ),
      ),
    [auth.permissions, auth.user?.is_superuser],
  );

  useEffect(() => {
    if (embedded && forcedTab && forcedTab !== activeTab) {
      setActiveTab(forcedTab);
    }
  }, [activeTab, embedded, forcedTab]);

  useEffect(() => {
    if (embedded) {
      return;
    }

    if (isAdminTab(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [activeTab, embedded, tabParam]);

  useEffect(() => {
    if (embedded || !visibleAdminTabs.length) {
      return;
    }

    if (!visibleAdminTabs.includes(activeTab)) {
      const fallbackTab = visibleAdminTabs[0];
      setActiveTab(fallbackTab);
      setSearchParams({ tab: fallbackTab }, { replace: true });
    }
  }, [activeTab, embedded, setSearchParams, visibleAdminTabs]);

  function bumpAdminTabResetKey(tab) {
    setTabResetKeys((current) => ({
      ...current,
      [tab]: (current[tab] ?? 0) + 1,
    }));
  }

  function resetAdminTabEntry(tab) {
    switch (tab) {
      case "materials":
        handleCloseMaterial();
        setMaterialForm(EMPTY_MATERIAL_FORM);
        break;
      case "masters":
        setPlantForm(EMPTY_PLANT_FORM);
        setWarehouseForm(EMPTY_WAREHOUSE_FORM);
        setStorageLocationForm(EMPTY_STORAGE_LOCATION_FORM);
        setBinForm(EMPTY_BIN_FORM);
        break;
      case "users":
        setUserForm(EMPTY_USER_FORM);
        break;
      case "roles":
        setRoleForm(EMPTY_ROLE_FORM);
        break;
      default:
        break;
    }
  }

  function navigateAdminTab(tab) {
    resetAdminTabEntry(tab);
    bumpAdminTabResetKey(tab);
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  }

  useEffect(() => {
    if (!embedded || !forcedTab || entryResetSignal <= 0) {
      return;
    }
    resetAdminTabEntry(forcedTab);
    bumpAdminTabResetKey(forcedTab);
  }, [embedded, entryResetSignal, forcedTab]);

  const permissionRows = useMemo(
    () => flattenPermissionCatalog(permissionCatalog.modules),
    [permissionCatalog.modules],
  );

  const inventoryByMaterialCode = useMemo(() => {
    const totals = new Map();
    for (const quant of inventoryQuants) {
      const current = totals.get(quant.material_code) ?? 0;
      totals.set(quant.material_code, current + Number(quant.available_qty));
    }
    return totals;
  }, [inventoryQuants]);

  const sortedPlants = useMemo(
    () =>
      [...(plants || [])].sort((left, right) => {
        const timeLeft = left.created_at ? new Date(left.created_at).getTime() : 0;
        const timeRight = right.created_at ? new Date(right.created_at).getTime() : 0;
        if (timeLeft !== timeRight) {
          return timeRight - timeLeft;
        }
        return Number(right.id || 0) - Number(left.id || 0);
      }),
    [plants],
  );
  const sortedWarehouses = useMemo(
    () =>
      [...(warehouses || [])].sort((left, right) => {
        const timeLeft = left.created_at ? new Date(left.created_at).getTime() : 0;
        const timeRight = right.created_at ? new Date(right.created_at).getTime() : 0;
        if (timeLeft !== timeRight) return timeRight - timeLeft;
        return String(right.id || "").localeCompare(String(left.id || ""));
      }),
    [warehouses],
  );
  const sortedStorageLocations = useMemo(
    () =>
      [...(storageLocations || [])].sort((left, right) => {
        const timeLeft = left.created_at ? new Date(left.created_at).getTime() : 0;
        const timeRight = right.created_at ? new Date(right.created_at).getTime() : 0;
        if (timeLeft !== timeRight) return timeRight - timeLeft;
        return String(right.id || "").localeCompare(String(left.id || ""));
      }),
    [storageLocations],
  );
  const sortedRacks = useMemo(
    () =>
      [...(racks || [])].sort((left, right) => {
        const timeLeft = left.created_at ? new Date(left.created_at).getTime() : 0;
        const timeRight = right.created_at ? new Date(right.created_at).getTime() : 0;
        if (timeLeft !== timeRight) return timeRight - timeLeft;
        return String(right.id || "").localeCompare(String(left.id || ""));
      }),
    [racks],
  );
  const sortedBins = useMemo(
    () =>
      [...(bins || [])].sort((left, right) => {
        const timeLeft = left.created_at ? new Date(left.created_at).getTime() : 0;
        const timeRight = right.created_at ? new Date(right.created_at).getTime() : 0;
        if (timeLeft !== timeRight) return timeRight - timeLeft;
        return String(right.id || "").localeCompare(String(left.id || ""));
      }),
    [bins],
  );

  const plantsById = useMemo(
    () => new Map((plants || []).map((plant) => [plant.id, plant])),
    [plants],
  );
  const warehousesById = useMemo(
    () => new Map((warehouses || []).map((warehouse) => [warehouse.id, warehouse])),
    [warehouses],
  );
  const storageLocationsById = useMemo(
    () =>
      new Map(
        (storageLocations || []).map((storageLocation) => [
          storageLocation.id,
          storageLocation,
        ]),
      ),
    [storageLocations],
  );
  const racksById = useMemo(
    () => new Map((racks || []).map((rack) => [rack.id, rack])),
    [racks],
  );

  const storageLocationWarehouses = useMemo(
    () =>
      storageLocationForm.plant_id
        ? sortedWarehouses.filter(
          (warehouse) =>
            String(warehouse.plant_id) === storageLocationForm.plant_id,
        )
        : sortedWarehouses,
    [sortedWarehouses, storageLocationForm.plant_id],
  );
  const binWarehouses = useMemo(
    () =>
      binForm.plant_id
        ? sortedWarehouses.filter(
          (warehouse) => String(warehouse.plant_id) === binForm.plant_id,
        )
        : sortedWarehouses,
    [sortedWarehouses, binForm.plant_id],
  );

  const storageLocationsForRack = useMemo(
    () =>
      rackForm.warehouse_id
        ? sortedStorageLocations.filter(
          (storageLocation) =>
            storageLocation.warehouse_id === rackForm.warehouse_id,
        )
        : sortedStorageLocations,
    [sortedStorageLocations, rackForm.warehouse_id],
  );

  const storageLocationsForBin = useMemo(
    () =>
      binForm.warehouse_id
        ? sortedStorageLocations.filter(
          (storageLocation) =>
            storageLocation.warehouse_id === binForm.warehouse_id,
        )
        : sortedStorageLocations,
    [sortedStorageLocations, binForm.warehouse_id],
  );

  const racksForBin = useMemo(
    () =>
      binForm.storage_location_id
        ? sortedRacks.filter(
          (rack) => rack.storage_location_id === binForm.storage_location_id,
        )
        : sortedRacks,
    [sortedRacks, binForm.storage_location_id],
  );

  useEffect(() => {
    void loadAdminData();
    return () => { adminLoadVersion.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsOnly]);

  useEffect(() => {
    if (!flash) return;
    if (flash.type === "error") {
      toast.error(flash.text);
    } else {
      toast.success(flash.text);
    }
  }, [flash]);

  async function refreshMasterData() {
    const data = await loadAdminMasterData();
    setPlants(data.plants);
    setWarehouses(data.warehouses);
    setSuppliers(data.suppliers || []);

    if (binWarehouseFilter) {
      const scoped = await loadBinsForWarehouse(binWarehouseFilter);
      setStorageLocations(scoped.storageLocations);
      setRacks(scoped.racks);
      setBins(scoped.bins);
    } else {
      setStorageLocations(data.storageLocations);
      setRacks(data.racks);
      setBins(data.bins);
    }
  }

  async function handleBinWarehouseFilterChange(warehouseId) {
    const nextFilter = warehouseId || "";
    setBinWarehouseFilter(nextFilter);
    setBinFilterLoading(true);
    setFlash(null);
    try {
      const scoped = await loadBinsForWarehouse(nextFilter || null);
      setStorageLocations(scoped.storageLocations);
      setRacks(scoped.racks);
      setBins(scoped.bins);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to load bins for the selected warehouse."),
      });
    } finally {
      setBinFilterLoading(false);
    }
  }

  async function refreshMaterialsData() {
    const [nextMaterials, nextInventoryQuants] = await Promise.all([
      loadMaterials(),
      loadAllInventoryQuants(),
    ]);
    setMaterials(nextMaterials);
    setInventoryQuants(nextInventoryQuants);
  }

  async function loadAdminData() {
    const version = ++adminLoadVersion.current;
    setLoading(true);
    setFlash(null);

    try {
      const data = await loadAdminPortalData({ settingsOnly });
      if (version !== adminLoadVersion.current) return;
      setUsers(data.users);
      setRoles(data.roles);
      setPermissionCatalog(data.permissionCatalog);
      setPlants(data.plants);
      setWarehouses(data.warehouses);
      setStorageLocations(data.storageLocations);
      setRacks(data.racks);
      setBins(data.bins);
      setSuppliers(data.suppliers || []);
      try {
        if (!settingsOnly) await refreshMaterialsData();
      } catch (caught) {
        setFlash({
          type: "error",
          text: renderAdminError(
            caught,
            "Admin loaded, but materials could not be fetched.",
          ),
        });
      }
      if (version !== adminLoadVersion.current) return;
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
      if (version === adminLoadVersion.current) setLoading(false);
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

  async function handleSavePlant() {
    if (!plantForm.name.trim() || !plantForm.code.trim()) {
      setFlash({
        type: "error",
        text: "Plant Name and Plant Code Are Required.",
      });
      return false;
    }

    const isEdit = masterFormMode === "edit";
    const trimmedName = plantForm.name.trim().toLowerCase();
    const trimmedCode = plantForm.code.trim().toUpperCase();

    const duplicateName = (plants || []).some(
      (p) => p.name?.trim().toLowerCase() === trimmedName && (!isEdit || String(p.id) !== String(editingEntityId))
    );
    if (duplicateName) {
      setFlash({
        type: "error",
        text: "A Plant with This Name Already Exists.",
      });
      return false;
    }

    const duplicateCode = (plants || []).some(
      (p) => p.code?.trim().toUpperCase() === trimmedCode && (!isEdit || String(p.id) !== String(editingEntityId))
    );
    if (duplicateCode) {
      setFlash({
        type: "error",
        text: "A Plant with This Code Already Exists.",
      });
      return false;
    }

    setWorking(isEdit ? "update-plant" : "create-plant");
    setFlash(null);

    try {
      if (isEdit) {
        await updatePlant(editingEntityId, plantForm);
      } else {
        await createPlant(plantForm);
      }
      setPlantForm(EMPTY_PLANT_FORM);
      await refreshMasterData();
      toast.success(isEdit ? "Plant updated." : "Plant created.");
      setFlash(null);
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, isEdit ? "Unable to update the plant." : "Unable to create the plant."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleDeletePlant(id) {
    if (!window.confirm("Are you sure you want to delete this plant?")) return;
    setWorking("delete-plant");
    setFlash(null);
    try {
      await deletePlant(id);
      await refreshMasterData();
      toast.success("Plant Deleted.");
    } catch (caught) {
      toast.error(renderAdminError(caught, "Unable to delete the plant."));
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveWarehouse() {
    if (
      !warehouseForm.plant_id ||
      !warehouseForm.warehouse_code.trim() ||
      !warehouseForm.warehouse_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Plant, Warehouse Code, and Warehouse Name Are Required.",
      });
      return false;
    }

    const isEdit = masterFormMode === "edit";
    const targetPlantId = String(warehouseForm.plant_id);
    const trimmedName = warehouseForm.warehouse_name.trim().toLowerCase();

    const duplicateNameInPlant = (warehouses || []).some(
      (w) =>
        String(w.plant_id) === targetPlantId &&
        w.warehouse_name?.trim().toLowerCase() === trimmedName &&
        (!isEdit || String(w.id) !== String(editingEntityId))
    );
    if (duplicateNameInPlant) {
      setFlash({
        type: "error",
        text: "A Warehouse with This Name Already Exists in the Selected Plant.",
      });
      return false;
    }

    setWorking(isEdit ? "update-warehouse" : "create-warehouse");
    setFlash(null);

    try {
      if (isEdit) {
        await updateWarehouse(editingEntityId, warehouseForm);
      } else {
        await createWarehouse(warehouseForm);
      }
      setWarehouseForm(EMPTY_WAREHOUSE_FORM);
      await refreshMasterData();
      toast.success(isEdit ? "Warehouse updated." : "Warehouse created.");
      setFlash(null);
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, isEdit ? "Unable to update the warehouse." : "Unable to create the warehouse."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleDeleteWarehouse(id) {
    if (!window.confirm("Are you sure you want to delete this warehouse?")) return;
    setWorking("delete-warehouse");
    setFlash(null);
    try {
      await deleteWarehouse(id);
      await refreshMasterData();
      toast.success("Warehouse Deleted.");
    } catch (caught) {
      toast.error(renderAdminError(caught, "Unable to delete the warehouse."));
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveStorageLocation() {
    if (
      !storageLocationForm.warehouse_id ||
      !storageLocationForm.storage_location_code.trim() ||
      !storageLocationForm.storage_location_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Warehouse, Storage Location Code, and Storage Location Name Are Required.",
      });
      return false;
    }

    const isEdit = masterFormMode === "edit";
    const targetWarehouseId = String(storageLocationForm.warehouse_id);
    const trimmedName = storageLocationForm.storage_location_name.trim().toLowerCase();

    const duplicateNameInWarehouse = (storageLocations || []).some(
      (s) =>
        String(s.warehouse_id) === targetWarehouseId &&
        s.storage_location_name?.trim().toLowerCase() === trimmedName &&
        (!isEdit || String(s.id) !== String(editingEntityId))
    );
    if (duplicateNameInWarehouse) {
      setFlash({
        type: "error",
        text: "A Storage Location with This Name Already Exists in the Selected Warehouse.",
      });
      return false;
    }

    setWorking(isEdit ? "update-storage-location" : "create-storage-location");
    setFlash(null);

    try {
      if (isEdit) {
        await updateStorageLocation(editingEntityId, storageLocationForm);
      } else {
        await createStorageLocation(storageLocationForm);
      }
      setStorageLocationForm(EMPTY_STORAGE_LOCATION_FORM);
      await refreshMasterData();
      toast.success(isEdit ? "Storage location updated." : "Storage location created.");
      setFlash(null);
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, isEdit ? "Unable to update the storage location." : "Unable to create the storage location."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleDeleteStorageLocation(id) {
    if (!window.confirm("Are you sure you want to delete this storage location?")) return;
    setWorking("delete-storage-location");
    setFlash(null);
    try {
      await deleteStorageLocation(id);
      await refreshMasterData();
      toast.success("Storage Location Deleted.");
    } catch (caught) {
      toast.error(renderAdminError(caught, "Unable to delete the storage location."));
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveRack() {
    if (
      !rackForm.storage_location_id ||
      !rackForm.rack_code.trim() ||
      !rackForm.rack_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Storage Location, Rack Code, and Rack Name Are Required.",
      });
      return false;
    }

    const isEdit = masterFormMode === "edit";
    const targetStorageLocId = String(rackForm.storage_location_id);
    const trimmedCode = rackForm.rack_code.trim().toUpperCase();

    const duplicateCodeInLoc = (racks || []).some(
      (r) =>
        String(r.storage_location_id) === targetStorageLocId &&
        r.rack_code?.trim().toUpperCase() === trimmedCode &&
        (!isEdit || String(r.id) !== String(editingEntityId))
    );
    if (duplicateCodeInLoc) {
      setFlash({
        type: "error",
        text: "A Rack with This Code Already Exists in the Selected Storage Location.",
      });
      return false;
    }

    setWorking(isEdit ? "update-rack" : "create-rack");
    setFlash(null);

    try {
      if (isEdit) {
        await updateRack(editingEntityId, rackForm);
      } else {
        await createRack(rackForm);
      }
      setRackForm(EMPTY_RACK_FORM);
      await refreshMasterData();
      toast.success(isEdit ? "Rack updated." : "Rack created.");
      setFlash(null);
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, isEdit ? "Unable to update the rack." : "Unable to create the rack."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleDeleteRack(id) {
    if (!window.confirm("Are you sure you want to delete this rack?")) return;
    setWorking("delete-rack");
    setFlash(null);
    try {
      await deleteRack(id);
      await refreshMasterData();
      toast.success("Rack Deleted.");
    } catch (caught) {
      toast.error(renderAdminError(caught, "Unable to delete the rack."));
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveBin() {
    if (
      !binForm.storage_location_id ||
      !binForm.rack_id ||
      !binForm.bin_code.trim() ||
      !binForm.bin_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Storage Location, Rack, Bin Code, and Bin Name Are Required.",
      });
      return false;
    }

    const isEdit = masterFormMode === "edit";
    const targetStorageLocId = String(binForm.storage_location_id);
    const trimmedName = binForm.bin_name.trim().toLowerCase();

    const duplicateNameInStorageLoc = (bins || []).some(
      (b) =>
        String(b.storage_location_id) === targetStorageLocId &&
        b.bin_name?.trim().toLowerCase() === trimmedName &&
        (!isEdit || String(b.id) !== String(editingEntityId))
    );
    if (duplicateNameInStorageLoc) {
      setFlash({
        type: "error",
        text: "A Bin with This Name Already Exists in the Selected Storage Location.",
      });
      return false;
    }

    if (binForm.rack_id) {
      const rackOk = (racks || []).some(
        (rack) =>
          String(rack.id) === String(binForm.rack_id) &&
          String(rack.storage_location_id) === targetStorageLocId,
      );
      if (!rackOk) {
        setFlash({
          type: "error",
          text: "Selected Rack Must Belong to the Same Storage Location as the Bin.",
        });
        return false;
      }
    }

    setWorking(isEdit ? "update-bin" : "create-bin");
    setFlash(null);

    try {
      if (isEdit) {
        await updateBin(editingEntityId, binForm);
      } else {
        await createBin(binForm);
      }
      setBinForm(EMPTY_BIN_FORM);
      await refreshMasterData();
      toast.success(isEdit ? "Bin updated." : "Bin created.");
      setFlash(null);
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, isEdit ? "Unable to update the bin." : "Unable to create the bin."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleDeleteBin(id) {
    if (!window.confirm("Are you sure you want to delete this bin?")) return;
    setWorking("delete-bin");
    setFlash(null);
    try {
      await deleteBin(id);
      await refreshMasterData();
      toast.success("Bin Deleted.");
    } catch (caught) {
      toast.error(renderAdminError(caught, "Unable to delete the bin."));
    } finally {
      setWorking(null);
    }
  }

  async function handleSaveSupplier() {
    if (!supplierForm.supplier_code.trim() || !supplierForm.supplier_name.trim()) {
      setFlash({
        type: "error",
        text: "Supplier Code and Supplier Name Are Required.",
      });
      return false;
    }

    const isEdit = masterFormMode === "edit";
    setWorking(isEdit ? "update-supplier" : "create-supplier");
    setFlash(null);

    try {
      await saveSupplier({
        ...supplierForm,
        id: isEdit ? editingEntityId : undefined,
      });
      setSupplierForm(EMPTY_SUPPLIER_FORM);
      await refreshMasterData();
      toast.success(isEdit ? "Supplier updated." : "Supplier created.");
      setFlash(null);
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, isEdit ? "Unable to update the supplier." : "Unable to create the supplier."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleDeleteSupplier(id) {
    if (!window.confirm("Are you sure you want to delete this supplier?")) return;
    setWorking("delete-supplier");
    setFlash(null);
    try {
      await deleteSupplier(id);
      await refreshMasterData();
      toast.success("Supplier Deleted.");
    } catch (caught) {
      toast.error(renderAdminError(caught, "Unable to delete the supplier."));
    } finally {
      setWorking(null);
    }
  }



  async function handleCreateMaterial() {
    if (
      !materialForm.material_code.trim() ||
      !materialForm.material_name.trim() ||
      !materialForm.base_uom.trim()
    ) {
      setFlash({
        type: "error",
        text: "Material Code, Description, and Base Unit of Measure Are Required.",
      });
      throw new Error("Validation Failed");
    }

    setWorking("create-material");
    setFlash(null);

    try {
      await createMaterial(materialForm);
      setMaterialForm(EMPTY_MATERIAL_FORM);
      await refreshMaterialsData();
      setFlash({ type: "success", text: "Material Created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the material."),
      });
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handleUpdateMaterial() {
    if (!selectedMaterial) {
      return;
    }

    if (!materialForm.material_name.trim() || !materialForm.base_uom.trim()) {
      setFlash({
        type: "error",
        text: "Description and Base Unit of Measure Are Required.",
      });
      throw new Error("Validation Failed");
    }

    setWorking("update-material");
    setFlash(null);

    try {
      const updated = await updateMaterial(
        selectedMaterial.material_code,
        materialForm,
      );
      setSelectedMaterial(updated);
      setMaterialForm(EMPTY_MATERIAL_FORM);
      await refreshMaterialsData();
      setFlash({ type: "success", text: "Material Updated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to update the material."),
      });
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handleOpenMaterial(material) {
    setSelectedMaterial(material);
    setMaterialDetailLoading(true);
    setMaterialGoodsReceiptsLoading(true);
    setMaterialMovementHistoryLoading(true);
    setSelectedMaterialQuants([]);
    setSelectedMaterialGoodsReceipts([]);
    setSelectedMaterialMovementHistory(null);

    try {
      const [fullMaterial, quants, goodsReceipts, movementHistory] = await Promise.all([
        loadMaterialDetail(material.material_code),
        loadMaterialInventoryQuants(material.material_code),
        loadMaterialGoodsReceiptHistory(material.material_code),
        loadMaterialMovementHistory(material.material_code),
      ]);
      setSelectedMaterial(fullMaterial);
      setSelectedMaterialQuants(quants);
      setSelectedMaterialGoodsReceipts(goodsReceipts);
      setSelectedMaterialMovementHistory(movementHistory);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to load material details."),
      });
    } finally {
      setMaterialDetailLoading(false);
      setMaterialGoodsReceiptsLoading(false);
      setMaterialMovementHistoryLoading(false);
    }
  }

  function handleCloseMaterial() {
    setSelectedMaterial(null);
    setSelectedMaterialQuants([]);
    setSelectedMaterialGoodsReceipts([]);
    setSelectedMaterialMovementHistory(null);
  }

  function handleExportMaterials() {
    const headers = [
      "Material Code",
      "Material Description",
      "Base Unit of Measure",
      "Inventory",
    ];
    const rows = materials.map((material) => [
      material.material_code,
      material.material_name,
      material.base_uom,
      String(inventoryByMaterialCode.get(material.material_code) ?? 0),
    ]);

    downloadXlsx(
      `materials-${new Date().toISOString().slice(0, 10)}.xlsx`,
      headers,
      rows,
      "Materials",
    );
  }

  function pickUser(user) {
    setActiveTab("users");
    setUserForm({
      id: user.id,
      full_name: user.full_name,
      username: user.username,
      phone: user.phone ?? "",
      email: user.email ?? "",
      role_id: user.role ? String(user.role.id) : "",
      org_unit_id: user.org_unit ? String(user.org_unit.id) : "",
      warehouse_id: user.warehouse_id ? String(user.warehouse_id) : "",
      warehouse_code: user.warehouse_code ?? "",
      is_active: user.is_active,
    });
  }

  async function pickRole(roleId) {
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
        warehouse_ids: (detail.warehouses || []).map((warehouse) =>
          String(warehouse.id),
        ),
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
    if (!userForm.full_name?.trim()) {
      setFlash({
        type: "error",
        text: "Full Name Is Required.",
      });
      return false;
    }

    if (!userForm.username?.trim()) {
      setFlash({
        type: "error",
        text: "Username Is Required.",
      });
      return false;
    }

    const phoneDigits = (userForm.phone || "").replace(/\D/g, "");
    if (!phoneDigits) {
      setFlash({
        type: "error",
        text: "Phone Number Is Required.",
      });
      return false;
    }

    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      setFlash({
        type: "error",
        text: "Phone Number Must Be a Valid 10-Digit Mobile Number Starting with 6, 7, 8, or 9.",
      });
      return false;
    }

    const emailTrim = (userForm.email || "").trim();
    if (!emailTrim) {
      setFlash({
        type: "error",
        text: "Email Address Is Required.",
      });
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrim)) {
      setFlash({
        type: "error",
        text: "Please Enter a Valid Email Address (e.g. user@company.com).",
      });
      return false;
    }

    if (!userForm.role_id) {
      setFlash({
        type: "error",
        text: "Please Select a Role for the User.",
      });
      return false;
    }

    setWorking("save-user");
    setFlash(null);

    try {
      const isEdit = Boolean(userForm.id);
      await saveUser(userForm);
      setFlash({
        type: "success",
        text: isEdit ? "User updated." : "User created.",
      });
      if (!isEdit) {
        setUserForm(EMPTY_USER_FORM);
      }
      await refreshUsers();
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save the user."),
      });
      return false;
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
        text: "Welcome Email Resent.",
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
    if (!roleForm.name.trim()) {
      setFlash({ type: "error", text: "Please enter a Role Name." });
      return false;
    }
    if (roleForm.name.trim().length > 128) {
      setFlash({ type: "error", text: "Role Name must be 128 characters or fewer." });
      return false;
    }
    const requiredSelections = [
      [roleForm.org_unit_ids, "Please select at least one Plant."],
      [roleForm.warehouse_ids, "Please select at least one Warehouse."],
      [roleForm.permission_ids, "Please select at least one Permission."],
    ];
    for (const [selection, message] of requiredSelections) {
      if (!selection?.length) {
        setFlash({ type: "error", text: message });
        return false;
      }
    }
    setWorking("save-role");
    setFlash(null);

    try {
      const isEdit = Boolean(roleForm.id);
      await saveRole(roleForm);
      setFlash({
        type: "success",
        text: isEdit ? "Role updated." : "Role created.",
      });
      if (!isEdit) {
        setRoleForm(EMPTY_ROLE_FORM);
      }
      await refreshRoles();
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to save the role."),
      });
      return false;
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
        text: "Permission Catalog Synchronized.",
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
      setFlash({ type: "success", text: "Password Policy Updated." });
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
      setFlash({ type: "success", text: "Auth Policy Updated." });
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
      setFlash({ type: "success", text: "Session Timeout Updated." });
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
      setFlash({ type: "success", text: "Financial Year Updated." });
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
      setFlash({
        type: "success",
        text: "Warehouse Barcode and QR Settings Updated.",
      });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(
          caught,
          "Unable to save warehouse barcode and QR settings.",
        ),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleToggleWarehouseQI(warehouseId, enabled) {
    setWorking(`toggle-qi-${warehouseId}`);
    try {
      await setWarehouseQualityInspection(warehouseId, enabled);
      await refreshMasterData();
      toast.success(
        `Quality Inspection ${enabled ? "enabled" : "disabled"} for warehouse.`,
      );
    } catch (caught) {
      toast.error(
        renderAdminError(caught, "Unable to update Quality Inspection setting."),
      );
    } finally {
      setWorking(null);
    }
  }

  async function handleToggleWarehouseScanMode(warehouseId, field, enabled) {
    const workingKey = `toggle-rfid-${field}-${warehouseId}`;
    setWorking(workingKey);
    const label = field === "bin" ? "Bin RFID" : "Material RFID";
    try {
      await setWarehouseScanMode(warehouseId, field, enabled);
      await refreshMasterData();
      toast.success(
        `${label} ${enabled ? "enabled" : "disabled"} for warehouse.`,
      );
    } catch (caught) {
      toast.error(
        renderAdminError(caught, `Unable to update ${label} setting.`),
      );
    } finally {
      setWorking(null);
    }
  }

  if (loading) {
    return <AdminPageLoading />;
  }

  const portalContent = (
    <AdminPage
      fullWidth
      viewportFill={activeTab === "masters" || activeTab === "materials"}
    >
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
          key={`masters-${tabResetKeys.masters ?? 0}`}
          working={working}
          plants={plants}
          warehouses={warehouses}
          storageLocations={storageLocations}
          racks={racks}
          bins={bins}
          suppliers={suppliers}
          sortedPlants={sortedPlants}
          sortedWarehouses={sortedWarehouses}
          sortedStorageLocations={sortedStorageLocations}
          sortedRacks={sortedRacks}
          sortedBins={sortedBins}
          plantsById={plantsById}
          warehousesById={warehousesById}
          storageLocationsById={storageLocationsById}
          racksById={racksById}
          storageLocationWarehouses={storageLocationWarehouses}
          binWarehouses={binWarehouses}
          storageLocationsForRack={storageLocationsForRack}
          storageLocationsForBin={storageLocationsForBin}
          racksForBin={racksForBin}
          plantForm={plantForm}
          warehouseForm={warehouseForm}
          storageLocationForm={storageLocationForm}
          rackForm={rackForm}
          binForm={binForm}
          supplierForm={supplierForm}
          emptyPlantForm={EMPTY_PLANT_FORM}
          emptyWarehouseForm={EMPTY_WAREHOUSE_FORM}
          emptyStorageLocationForm={EMPTY_STORAGE_LOCATION_FORM}
          emptyRackForm={EMPTY_RACK_FORM}
          emptyBinForm={EMPTY_BIN_FORM}
          emptySupplierForm={EMPTY_SUPPLIER_FORM}
          setPlantForm={setPlantForm}
          setWarehouseForm={setWarehouseForm}
          setStorageLocationForm={setStorageLocationForm}
          setRackForm={setRackForm}
          setBinForm={setBinForm}
          setSupplierForm={setSupplierForm}
          onCreatePlant={() => handleSavePlant()}
          onCreateWarehouse={() => handleSaveWarehouse()}
          onCreateStorageLocation={() => handleSaveStorageLocation()}
          onCreateRack={() => handleSaveRack()}
          onCreateBin={() => handleSaveBin()}
          onCreateSupplier={() => handleSaveSupplier()}
          onDeletePlant={handleDeletePlant}
          onDeleteWarehouse={handleDeleteWarehouse}
          onDeleteStorageLocation={handleDeleteStorageLocation}
          onDeleteRack={handleDeleteRack}
          onDeleteBin={handleDeleteBin}
          onDeleteSupplier={handleDeleteSupplier}
          masterFormMode={masterFormMode}
          setMasterFormMode={setMasterFormMode}
          setEditingEntityId={setEditingEntityId}
          flash={flash}
          binWarehouseFilter={binWarehouseFilter}
          onBinWarehouseFilterChange={handleBinWarehouseFilterChange}
          binFilterLoading={binFilterLoading}
        />
      ) : null}

      {activeTab === "materials" ? (
        <MaterialMasterSection
          key={`materials-${tabResetKeys.materials ?? 0}`}
          working={working}
          materials={materials}
          inventoryByMaterialCode={inventoryByMaterialCode}
          materialForm={materialForm}
          emptyMaterialForm={EMPTY_MATERIAL_FORM}
          selectedMaterial={selectedMaterial}
          selectedMaterialQuants={selectedMaterialQuants}
          selectedMaterialGoodsReceipts={selectedMaterialGoodsReceipts}
          selectedMaterialMovementHistory={selectedMaterialMovementHistory}
          detailLoading={materialDetailLoading}
          goodsReceiptsLoading={materialGoodsReceiptsLoading}
          movementHistoryLoading={materialMovementHistoryLoading}
          setMaterialForm={setMaterialForm}
          onOpenMaterial={(material) => void handleOpenMaterial(material)}
          onCloseMaterial={handleCloseMaterial}
          onCreateMaterial={handleCreateMaterial}
          onUpdateMaterial={handleUpdateMaterial}
          onExportMaterials={handleExportMaterials}
          onReloadMaterials={loadAdminData}
        />
      ) : null}

      {activeTab === "material-serials" ? (
        <MaterialSerialsSection key={`serials-${tabResetKeys["material-serials"] ?? 0}`} />
      ) : null}

      {activeTab === "users" ? (
        <UsersSection
          working={working}
          users={users}
          roles={roles}
          plants={plants}
          warehouses={warehouses}
          userForm={userForm}
          emptyUserForm={EMPTY_USER_FORM}
          setUserForm={setUserForm}
          onPickUser={pickUser}
          onSaveUser={() => handleSaveUser()}
          onResendWelcome={() => void handleResendWelcome()}
        />
      ) : null}

      {activeTab === "roles" ? (
        <RolesSection
          working={working}
          roles={roles}
          plants={plants}
          warehouses={warehouses}
          permissionCatalog={permissionCatalog}
          roleForm={roleForm}
          emptyRoleForm={EMPTY_ROLE_FORM}
          setRoleForm={setRoleForm}
          onPickRole={(roleId) => pickRole(roleId)}
          onSaveRole={() => handleSaveRole()}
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
        <div className="space-y-4">
          <WorkspaceTabs
            value={settingsSubTab}
            onValueChange={setSettingsSubTab}
            className="w-full"
          >
            <WorkspaceTabsList>
              <WorkspaceTabsTrigger value="integration" className="gap-2">
                <Network className="size-4" />
                <span>Integration</span>
              </WorkspaceTabsTrigger>
              <WorkspaceTabsTrigger value="email" className="gap-2">
                <Mail className="size-4" />
                <span>Email Configuration</span>
              </WorkspaceTabsTrigger>
              <WorkspaceTabsTrigger value="policies" className="gap-2">
                <ShieldCheck className="size-4" />
                <span>Policies & Security</span>
              </WorkspaceTabsTrigger>
            </WorkspaceTabsList>

            <WorkspaceTabsContent value="integration" className="mt-4">
              <IntegrationSection mode="settings" />
            </WorkspaceTabsContent>

            <WorkspaceTabsContent value="email" className="mt-4">
              <EmailSettingsSection userEmail={auth.user?.email || ""} />
            </WorkspaceTabsContent>

            <WorkspaceTabsContent value="policies" className="mt-4">
              <SettingsSection
                working={working}
                authPolicy={authPolicy}
                passwordPolicy={passwordPolicy}
                sessionIdle={sessionIdle}
                financialYear={financialYear}
                warehouses={warehouses}
                plants={plants}
                setAuthPolicy={setAuthPolicy}
                setPasswordPolicy={setPasswordPolicy}
                setSessionIdle={setSessionIdle}
                setFinancialYear={setFinancialYear}
                onSaveAuthPolicy={() => void handleSaveAuthPolicy()}
                onSavePasswordPolicy={() => void handleSavePasswordPolicy()}
                onSaveSessionIdle={() => void handleSaveSessionIdle()}
                onSaveFinancialYear={() => void handleSaveFinancialYear()}
                onToggleWarehouseQI={handleToggleWarehouseQI}
                onToggleWarehouseScanMode={handleToggleWarehouseScanMode}
              />
            </WorkspaceTabsContent>
          </WorkspaceTabs>
        </div>
      ) : null}

      {activeTab === "integration" ? (
        <IntegrationSection mode="logs" />
      ) : null}
    </AdminPage>
  );

  if (embedded) {
    return portalContent;
  }

  return (
    <WmsAdminLayout
      activeTab={activeTab}
      onNavigate={navigateAdminTab}
      visibleTabs={visibleAdminTabs}
      canOpenWorkspace={auth.canOpenWorkspace}
      userName={auth.user?.full_name ?? "Admin user"}
      userRole={auth.user?.role ?? "Administrator"}
      userContact={auth.user?.email ?? auth.user?.phone ?? "Signed in"}
      onSignOut={() => auth.logout()}
    >
      {portalContent}
    </WmsAdminLayout>
  );
}
