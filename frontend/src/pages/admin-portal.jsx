import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AdminPage } from "@/components/layout/admin-page";
import { WmsAdminLayout } from "@/components/layout/wms-admin-layout";
import { useAuth } from "@/context/auth-context";
import {
  createBin,
  createMaterial,
  createPlant,
  createPurchaseOrder,
  createStorageLocation,
  createStorageType,
  createWarehouse,
  createStation,
  createRack,
  createLevel,
  loadAdminMasterData,
  loadAdminPortalData,
  loadAllInventoryQuants,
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
  saveUser,
  syncPermissionCatalog,
} from "../features/admin/api/admin-portal-api";
import { MasterSetupSection } from "../features/admin/sections/master-setup-section";
import { MaterialMasterSection } from "../features/admin/sections/material-master-section";
import { OverviewSection } from "../features/admin/sections/overview-section";
import { PermissionsSection } from "../features/admin/sections/permissions-section";
import { RolesSection } from "../features/admin/sections/roles-section";
import { SettingsSection } from "../features/admin/sections/settings-section";
import { UsersSection } from "../features/admin/sections/users-section";
import {
  createPurchaseOrderFormState,
  EMPTY_BIN_FORM,
  EMPTY_MATERIAL_FORM,
  EMPTY_PLANT_FORM,
  EMPTY_ROLE_FORM,
  EMPTY_STORAGE_LOCATION_FORM,
  EMPTY_STORAGE_TYPE_FORM,
  EMPTY_STATION_FORM,
  EMPTY_RACK_FORM,
  EMPTY_LEVEL_FORM,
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
  const [storageTypes, setStorageTypes] = useState([]);
  const [stations, setStations] = useState([]);
  const [stationForm, setStationForm] = useState(EMPTY_STATION_FORM);
  const [racks, setRacks] = useState([]);
  const [levels, setLevels] = useState([]);
  const [rackForm, setRackForm] = useState(EMPTY_RACK_FORM);
  const [levelForm, setLevelForm] = useState(EMPTY_LEVEL_FORM);
  const [bins, setBins] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [purchaseOrderFormOptions, setPurchaseOrderFormOptions] = useState({
    plants: [],
    warehouses: [],
    suppliers: [],
    materials: [],
  });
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
  const [storageTypeForm, setStorageTypeForm] = useState(
    EMPTY_STORAGE_TYPE_FORM,
  );
  const [binForm, setBinForm] = useState(EMPTY_BIN_FORM);
  const [purchaseOrderForm, setPurchaseOrderForm] = useState(
    createPurchaseOrderFormState(),
  );
  const [materialForm, setMaterialForm] = useState(EMPTY_MATERIAL_FORM);
  const [tabResetKeys, setTabResetKeys] = useState({});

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

  const visibleAdminTabs = useMemo(
    () =>
      [
        "overview",
        "masters",
        "materials",
        "users",
        "roles",
        "permissions",
        "settings",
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
        setStorageTypeForm(EMPTY_STORAGE_TYPE_FORM);
        setStationForm(EMPTY_STATION_FORM);
        setRackForm(EMPTY_RACK_FORM);
        setLevelForm(EMPTY_LEVEL_FORM);
        setBinForm(EMPTY_BIN_FORM);
        setPurchaseOrderForm(createPurchaseOrderFormState());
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
      [...plants].sort((left, right) => left.code.localeCompare(right.code)),
    [plants],
  );
  const sortedWarehouses = useMemo(
    () =>
      [...warehouses].sort((left, right) =>
        left.warehouse_code.localeCompare(right.warehouse_code),
      ),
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
    () =>
      [...storageTypes].sort((left, right) =>
        left.storage_type_code.localeCompare(right.storage_type_code),
      ),
    [storageTypes],
  );
  const sortedBins = useMemo(
    () =>
      [...bins].sort((left, right) =>
        left.bin_code.localeCompare(right.bin_code),
      ),
    [bins],
  );
  const sortedStations = useMemo(
    () =>
      [...stations].sort((left, right) =>
        left.station_code.localeCompare(right.station_code),
      ),
    [stations],
  );
  const sortedRacks = useMemo(
    () =>
      [...racks].sort((left, right) =>
        left.rack_code.localeCompare(right.rack_code),
      ),
    [racks],
  );
  const sortedLevels = useMemo(
    () =>
      [...levels].sort((left, right) =>
        left.level_code.localeCompare(right.level_code),
      ),
    [levels],
  );

  const plantsById = useMemo(
    () => new Map(plants.map((plant) => [plant.id, plant])),
    [plants],
  );
  const warehousesById = useMemo(
    () => new Map(warehouses.map((warehouse) => [warehouse.id, warehouse])),
    [warehouses],
  );
  const storageLocationsById = useMemo(
    () =>
      new Map(
        storageLocations.map((storageLocation) => [
          storageLocation.id,
          storageLocation,
        ]),
      ),
    [storageLocations],
  );
  const storageTypesById = useMemo(
    () =>
      new Map(storageTypes.map((storageType) => [storageType.id, storageType])),
    [storageTypes],
  );
  const stationsById = useMemo(
    () => new Map(stations.map((s) => [s.id, s])),
    [stations],
  );
  const racksById = useMemo(
    () => new Map(racks.map((r) => [r.id, r])),
    [racks],
  );
  const levelsById = useMemo(
    () => new Map(levels.map((l) => [l.id, l])),
    [levels],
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
  const storageTypeWarehouses = useMemo(
    () =>
      storageTypeForm.plant_id
        ? sortedWarehouses.filter(
            (warehouse) =>
              String(warehouse.plant_id) === storageTypeForm.plant_id,
          )
        : sortedWarehouses,
    [sortedWarehouses, storageTypeForm.plant_id],
  );
  const stationWarehouses = useMemo(
    () =>
      stationForm.plant_id
        ? sortedWarehouses.filter(
            (warehouse) => String(warehouse.plant_id) === stationForm.plant_id,
          )
        : sortedWarehouses,
    [sortedWarehouses, stationForm.plant_id],
  );
  const rackWarehouses = useMemo(
    () =>
      rackForm.plant_id
        ? sortedWarehouses.filter(
            (warehouse) => String(warehouse.plant_id) === rackForm.plant_id,
          )
        : sortedWarehouses,
    [sortedWarehouses, rackForm.plant_id],
  );
  const levelWarehouses = useMemo(
    () =>
      levelForm.plant_id
        ? sortedWarehouses.filter(
            (warehouse) => String(warehouse.plant_id) === levelForm.plant_id,
          )
        : sortedWarehouses,
    [sortedWarehouses, levelForm.plant_id],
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

  const storageLocationsForType = useMemo(
    () =>
      storageTypeForm.warehouse_id
        ? sortedStorageLocations.filter(
            (storageLocation) =>
              storageLocation.warehouse_id === storageTypeForm.warehouse_id,
          )
        : sortedStorageLocations,
    [sortedStorageLocations, storageTypeForm.warehouse_id],
  );
  const storageLocationsForStation = useMemo(
    () =>
      stationForm.warehouse_id
        ? sortedStorageLocations.filter(
            (location) => location.warehouse_id === stationForm.warehouse_id,
          )
        : sortedStorageLocations,
    [sortedStorageLocations, stationForm.warehouse_id],
  );
  const storageLocationsForRack = useMemo(
    () =>
      rackForm.warehouse_id
        ? sortedStorageLocations.filter(
            (location) => location.warehouse_id === rackForm.warehouse_id,
          )
        : sortedStorageLocations,
    [sortedStorageLocations, rackForm.warehouse_id],
  );
  const storageLocationsForLevel = useMemo(
    () =>
      levelForm.warehouse_id
        ? sortedStorageLocations.filter(
            (location) => location.warehouse_id === levelForm.warehouse_id,
          )
        : sortedStorageLocations,
    [sortedStorageLocations, levelForm.warehouse_id],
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
  const storageTypesForBin = useMemo(
    () =>
      binForm.storage_location_id
        ? sortedStorageTypes.filter(
            (storageType) =>
              storageType.storage_location_id === binForm.storage_location_id,
          )
        : sortedStorageTypes,
    [sortedStorageTypes, binForm.storage_location_id],
  );
  const stationsForRack = useMemo(
    () =>
      rackForm.storage_location_id
        ? sortedStations.filter(
            (station) =>
              station.storage_location_id === rackForm.storage_location_id,
          )
        : sortedStations,
    [sortedStations, rackForm.storage_location_id],
  );
  const stationsForLevel = useMemo(
    () =>
      levelForm.storage_location_id
        ? sortedStations.filter(
            (station) =>
              station.storage_location_id === levelForm.storage_location_id,
          )
        : sortedStations,
    [sortedStations, levelForm.storage_location_id],
  );
  const stationsForBin = useMemo(
    () =>
      binForm.storage_location_id
        ? sortedStations.filter(
            (station) =>
              station.storage_location_id === binForm.storage_location_id,
          )
        : sortedStations,
    [sortedStations, binForm.storage_location_id],
  );
  const racksForLevel = useMemo(
    () =>
      levelForm.station_id
        ? sortedRacks.filter((rack) => rack.station_id === levelForm.station_id)
        : sortedRacks,
    [sortedRacks, levelForm.station_id],
  );
  const levelsForBin = useMemo(
    () =>
      binForm.rack_id
        ? sortedLevels.filter((level) => level.rack_id === binForm.rack_id)
        : sortedLevels,
    [sortedLevels, binForm.rack_id],
  );
  const racksForBin = useMemo(
    () =>
      binForm.station_id
        ? sortedRacks.filter((rack) => rack.station_id === binForm.station_id)
        : sortedRacks,
    [sortedRacks, binForm.station_id],
  );

  useEffect(() => {
    void loadAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setStorageLocations(data.storageLocations);
    setStorageTypes(data.storageTypes);
    setStations(data.stations);
    setRacks(data.racks);
    setLevels(data.levels);
    setBins(data.bins);
    setPurchaseOrders(data.purchaseOrders);
    setPurchaseOrderFormOptions(data.purchaseOrderFormOptions);
  }

  async function refreshMaterialsData() {
    const [nextMaterials, nextInventoryQuants] = await Promise.all([
      loadMaterials(),
      loadAllInventoryQuants(),
    ]);
    setMaterials(nextMaterials);
    setInventoryQuants(nextInventoryQuants);
    setPurchaseOrderFormOptions((current) => ({
      ...current,
      materials: nextMaterials.map((material) => ({
        id: material.id,
        material_code: material.material_code,
        material_name: material.material_name,
        material_description: material.material_description,
        base_uom: material.base_uom,
        material_group: material.material_group,
        is_batch_managed: material.is_batch_managed,
        is_serial_managed: material.is_serial_managed,
      })),
    }));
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
      setStations(data.stations);
      setRacks(data.racks);
      setLevels(data.levels);
      setBins(data.bins);
      setPurchaseOrders(data.purchaseOrders);
      setPurchaseOrderFormOptions(data.purchaseOrderFormOptions);
      try {
        await refreshMaterialsData();
      } catch (caught) {
        setFlash({
          type: "error",
          text: renderAdminError(
            caught,
            "Admin loaded, but materials could not be fetched.",
          ),
        });
      }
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
      return false;
    }

    setWorking("create-plant");
    setFlash(null);

    try {
      const createdPlant = await createPlant(plantForm);
      setPlantForm(EMPTY_PLANT_FORM);

      setPlants((current) => {
        const next = current.filter((plant) => plant.id !== createdPlant.id);
        next.push(createdPlant);
        next.sort((left, right) => left.name.localeCompare(right.name));
        return next;
      });

      try {
        await refreshMasterData();
      } catch {
        // Keep the optimistic local state when non-critical refresh calls fail.
      }

      setFlash({ type: "success", text: "Plant created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the plant."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateWarehouse() {
    if (
      !warehouseForm.plant_id ||
      !warehouseForm.warehouse_code.trim() ||
      !warehouseForm.warehouse_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Plant, warehouse code, and warehouse name are required.",
      });
      return false;
    }

    setWorking("create-warehouse");
    setFlash(null);

    try {
      await createWarehouse(warehouseForm);
      setWarehouseForm(EMPTY_WAREHOUSE_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Warehouse created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the warehouse."),
      });
      return false;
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
      return false;
    }

    setWorking("create-storage-location");
    setFlash(null);

    try {
      await createStorageLocation(storageLocationForm);
      setStorageLocationForm(EMPTY_STORAGE_LOCATION_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Storage location created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(
          caught,
          "Unable to create the storage location.",
        ),
      });
      return false;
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
      return false;
    }

    setWorking("create-storage-type");
    setFlash(null);

    try {
      await createStorageType(storageTypeForm);
      setStorageTypeForm(EMPTY_STORAGE_TYPE_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Storage type created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the storage type."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateBin() {
    if (
      !binForm.level_id ||
      !binForm.bin_code.trim() ||
      !binForm.bin_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Level, bin code, and bin name are required.",
      });
      return false;
    }

    setWorking("create-bin");
    setFlash(null);

    try {
      await createBin(binForm);
      setBinForm(EMPTY_BIN_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Bin created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the bin."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateStation() {
    if (
      !stationForm.storage_location_id ||
      !stationForm.station_code.trim() ||
      !stationForm.station_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Storage location, station code, and station name are required.",
      });
      return false;
    }

    setWorking("create-station");
    setFlash(null);

    try {
      await createStation(stationForm);
      setStationForm(EMPTY_STATION_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Station created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the station."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateRack() {
    if (
      !rackForm.station_id ||
      !rackForm.rack_code.trim() ||
      !rackForm.rack_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Station, rack code, and rack name are required.",
      });
      return false;
    }

    setWorking("create-rack");
    setFlash(null);

    try {
      await createRack(rackForm);
      setRackForm(EMPTY_RACK_FORM);
        setLevelForm(EMPTY_LEVEL_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Rack created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the rack."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateLevel() {
    if (
      !levelForm.rack_id ||
      !levelForm.level_code.trim() ||
      !levelForm.level_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Rack, level code, and level name are required.",
      });
      return false;
    }

    setWorking("create-level");
    setFlash(null);

    try {
      await createLevel(levelForm);
      setLevelForm(EMPTY_LEVEL_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Level created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the level."),
      });
      return false;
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

    if (
      !purchaseOrderForm.items.some(
        (item) => item.material_code.trim() && item.quantity.trim(),
      )
    ) {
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

  async function handleCreateMaterial() {
    if (
      !materialForm.material_code.trim() ||
      !materialForm.material_name.trim() ||
      !materialForm.base_uom.trim()
    ) {
      setFlash({
        type: "error",
        text: "Material number, description, and base unit of measure are required.",
      });
      return;
    }

    setWorking("create-material");
    setFlash(null);

    try {
      await createMaterial(materialForm);
      setMaterialForm(EMPTY_MATERIAL_FORM);
      await refreshMaterialsData();
      setFlash({ type: "success", text: "Material created." });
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
        text: "Description and base unit of measure are required.",
      });
      return;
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
      setFlash({ type: "success", text: "Material updated." });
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
      const [quants, goodsReceipts, movementHistory] = await Promise.all([
        loadMaterialInventoryQuants(material.material_code),
        loadMaterialGoodsReceiptHistory(material.material_code),
        loadMaterialMovementHistory(material.material_code),
      ]);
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
    const rows = [
      [
        "Material Number",
        "Material Description",
        "Base Unit of Measure",
        "Inventory",
      ],
      ...materials.map((material) => [
        material.material_code,
        material.material_name,
        material.base_uom,
        String(inventoryByMaterialCode.get(material.material_code) ?? 0),
      ]),
    ];

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "materials.csv";
    anchor.click();
    URL.revokeObjectURL(url);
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
      setFlash({
        type: "success",
        text: isEdit ? "User updated." : "User created.",
      });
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
      setFlash({
        type: "success",
        text: isEdit ? "Role updated." : "Role created.",
      });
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
      setFlash({
        type: "success",
        text: "Warehouse barcode and QR settings updated.",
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

  if (loading) {
    if (embedded) {
      return <p className="text-sm text-muted-foreground">Loading...</p>;
    }

    return (
      <main className="screen-center">
        <div className="loading-panel">
          <span className="dot-pulse" />
          <p>Loading admin control panel...</p>
        </div>
      </main>
    );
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
          storageTypes={storageTypes}
          stations={stations}
          racks={racks}
          levels={levels}
          bins={bins}
          purchaseOrders={purchaseOrders}
          purchaseOrderFormOptions={purchaseOrderFormOptions}
          sortedPlants={sortedPlants}
          sortedWarehouses={sortedWarehouses}
          sortedStorageLocations={sortedStorageLocations}
          sortedStorageTypes={sortedStorageTypes}
          sortedStations={sortedStations}
          sortedRacks={sortedRacks}
          sortedLevels={sortedLevels}
          sortedBins={sortedBins}
          plantsById={plantsById}
          warehousesById={warehousesById}
          storageLocationsById={storageLocationsById}
          storageTypesById={storageTypesById}
          stationsById={stationsById}
          racksById={racksById}
          levelsById={levelsById}
          storageLocationWarehouses={storageLocationWarehouses}
          storageTypeWarehouses={storageTypeWarehouses}
          stationWarehouses={stationWarehouses}
          rackWarehouses={rackWarehouses}
          binWarehouses={binWarehouses}
          storageLocationsForType={storageLocationsForType}
          storageLocationsForStation={storageLocationsForStation}
          storageLocationsForRack={storageLocationsForRack}
          storageLocationsForLevel={storageLocationsForLevel}
          storageLocationsForBin={storageLocationsForBin}
          storageTypesForBin={storageTypesForBin}
          stationsForRack={stationsForRack}
          stationsForLevel={stationsForLevel}
          stationsForBin={stationsForBin}
          racksForBin={racksForBin}
          racksForLevel={racksForLevel}
          levelsForBin={levelsForBin}
          plantForm={plantForm}
          warehouseForm={warehouseForm}
          storageLocationForm={storageLocationForm}
          storageTypeForm={storageTypeForm}
          stationForm={stationForm}
          rackForm={rackForm}
          levelForm={levelForm}
          binForm={binForm}
          purchaseOrderForm={purchaseOrderForm}
          emptyPlantForm={EMPTY_PLANT_FORM}
          emptyWarehouseForm={EMPTY_WAREHOUSE_FORM}
          emptyStorageLocationForm={EMPTY_STORAGE_LOCATION_FORM}
          emptyStorageTypeForm={EMPTY_STORAGE_TYPE_FORM}
          emptyStationForm={EMPTY_STATION_FORM}
          emptyRackForm={EMPTY_RACK_FORM}
          emptyLevelForm={EMPTY_LEVEL_FORM}
          emptyBinForm={EMPTY_BIN_FORM}
          setPlantForm={setPlantForm}
          setWarehouseForm={setWarehouseForm}
          setStorageLocationForm={setStorageLocationForm}
          setStorageTypeForm={setStorageTypeForm}
          setStationForm={setStationForm}
          setRackForm={setRackForm}
          setLevelForm={setLevelForm}
          setBinForm={setBinForm}
          setPurchaseOrderForm={setPurchaseOrderForm}
          onCreatePlant={() => handleCreatePlant()}
          onCreateWarehouse={() => handleCreateWarehouse()}
          onCreateStorageLocation={() => handleCreateStorageLocation()}
          onCreateStorageType={() => handleCreateStorageType()}
          onCreateStation={() => handleCreateStation()}
          onCreateRack={() => handleCreateRack()}
          onCreateLevel={() => handleCreateLevel()}
          onCreateBin={() => handleCreateBin()}
          onCreatePurchaseOrder={() => void handleCreatePurchaseOrder()}
          onResetPurchaseOrderForm={() =>
            setPurchaseOrderForm(createPurchaseOrderFormState())
          }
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
          onCreateMaterial={() => void handleCreateMaterial()}
          onUpdateMaterial={() => void handleUpdateMaterial()}
          onExportMaterials={handleExportMaterials}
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
          onSaveWarehouseCodeSettings={() =>
            void handleSaveWarehouseCodeSettings()
          }
        />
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
