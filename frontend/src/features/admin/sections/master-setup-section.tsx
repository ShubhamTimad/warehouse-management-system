import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Boxes, Factory, MapPin, Package, ShoppingCart, Warehouse } from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import {
  AdminDataTable,
  AdminTableBodyRow,
  WorkspaceTabs,
  WorkspaceTabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/layout/list-page-ui";
import {
  AdminStatusBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import type {
  BinResponse,
  OrgUnitPublic,
  PurchaseOrderFormOptionsPublic,
  PurchaseOrderPublic,
  StorageLocationResponse,
  StorageTypeResponse,
  WarehouseResponse,
} from "../../../types/api";
import { PurchaseOrderMasterSection } from "./purchase-order-master-section";
import type {
  BinFormState,
  PlantFormState,
  PurchaseOrderFormState,
  StorageLocationFormState,
  StorageTypeFormState,
  WarehouseFormState,
} from "../types";
import { MasterCreateDialog, MasterEntityToolbar } from "../components/master-entity-ui";
import {
  MasterField,
  MasterFieldSelect,
  MasterFormGrid,
  masterInputClass,
  type MasterSelectOption,
} from "../components/master-setup-ui";

type MasterEntityTab =
  | "plants"
  | "warehouses"
  | "storage-locations"
  | "storage-types"
  | "destination-bins"
  | "purchase-orders";

type CreateDialogKey = Exclude<MasterEntityTab, "purchase-orders">;

interface MasterSetupSectionProps {
  working: string | null;
  plants: OrgUnitPublic[];
  warehouses: WarehouseResponse[];
  storageLocations: StorageLocationResponse[];
  storageTypes: StorageTypeResponse[];
  bins: BinResponse[];
  purchaseOrders: PurchaseOrderPublic[];
  purchaseOrderFormOptions: PurchaseOrderFormOptionsPublic;
  sortedPlants: OrgUnitPublic[];
  sortedWarehouses: WarehouseResponse[];
  sortedStorageLocations: StorageLocationResponse[];
  sortedStorageTypes: StorageTypeResponse[];
  sortedBins: BinResponse[];
  plantsById: Map<number, OrgUnitPublic>;
  warehousesById: Map<string, WarehouseResponse>;
  storageLocationsById: Map<string, StorageLocationResponse>;
  storageTypesById: Map<string, StorageTypeResponse>;
  storageLocationWarehouses: WarehouseResponse[];
  storageTypeWarehouses: WarehouseResponse[];
  binWarehouses: WarehouseResponse[];
  storageLocationsForType: StorageLocationResponse[];
  storageLocationsForBin: StorageLocationResponse[];
  storageTypesForBin: StorageTypeResponse[];
  plantForm: PlantFormState;
  warehouseForm: WarehouseFormState;
  storageLocationForm: StorageLocationFormState;
  storageTypeForm: StorageTypeFormState;
  binForm: BinFormState;
  purchaseOrderForm: PurchaseOrderFormState;
  emptyPlantForm: PlantFormState;
  emptyWarehouseForm: WarehouseFormState;
  emptyStorageLocationForm: StorageLocationFormState;
  emptyStorageTypeForm: StorageTypeFormState;
  emptyBinForm: BinFormState;
  setPlantForm: Dispatch<SetStateAction<PlantFormState>>;
  setWarehouseForm: Dispatch<SetStateAction<WarehouseFormState>>;
  setStorageLocationForm: Dispatch<SetStateAction<StorageLocationFormState>>;
  setStorageTypeForm: Dispatch<SetStateAction<StorageTypeFormState>>;
  setBinForm: Dispatch<SetStateAction<BinFormState>>;
  setPurchaseOrderForm: Dispatch<SetStateAction<PurchaseOrderFormState>>;
  onCreatePlant: () => Promise<boolean>;
  onCreateWarehouse: () => Promise<boolean>;
  onCreateStorageLocation: () => Promise<boolean>;
  onCreateStorageType: () => Promise<boolean>;
  onCreateBin: () => Promise<boolean>;
  onCreatePurchaseOrder: () => void;
  onResetPurchaseOrderForm: () => void;
}

const compactCellClass = "py-2.5";

function plantSelectOptions(plants: OrgUnitPublic[]): MasterSelectOption[] {
  return [
    { value: "", label: "Select a plant" },
    ...plants.map((plant) => ({ value: String(plant.id), label: `${plant.code} · ${plant.name}` })),
  ];
}

function warehouseSelectOptions(warehouses: WarehouseResponse[]): MasterSelectOption[] {
  return [
    { value: "", label: "Select a warehouse" },
    ...warehouses.map((warehouse) => ({
      value: warehouse.id,
      label: `${warehouse.warehouse_code} · ${warehouse.warehouse_name}`,
    })),
  ];
}

function storageLocationSelectOptions(locations: StorageLocationResponse[]): MasterSelectOption[] {
  return [
    { value: "", label: "Select a storage location" },
    ...locations.map((location) => ({
      value: location.id,
      label: `${location.storage_location_code} · ${location.storage_location_name}`,
    })),
  ];
}

function storageTypeSelectOptions(types: StorageTypeResponse[]): MasterSelectOption[] {
  return [
    { value: "", label: "Select a storage type" },
    ...types.map((type) => ({
      value: type.id,
      label: `${type.storage_type_code} · ${type.storage_type_name}`,
    })),
  ];
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}

function resolveBinHierarchy(
  bin: BinResponse,
  storageTypesById: Map<string, StorageTypeResponse>,
  storageLocationsById: Map<string, StorageLocationResponse>,
  warehousesById: Map<string, WarehouseResponse>,
  plantsById: Map<number, OrgUnitPublic>,
) {
  const storageType = storageTypesById.get(bin.storage_type_id);
  const storageLocation = storageType ? storageLocationsById.get(storageType.storage_location_id) : undefined;
  const warehouse = storageLocation ? warehousesById.get(storageLocation.warehouse_id) : undefined;
  const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
  return { storageType, storageLocation, warehouse, plant };
}

export function MasterSetupSection({
  working,
  plants,
  warehouses,
  storageLocations,
  storageTypes,
  bins,
  purchaseOrders,
  purchaseOrderFormOptions,
  sortedPlants,
  sortedWarehouses,
  sortedStorageLocations,
  sortedStorageTypes,
  sortedBins,
  plantsById,
  warehousesById,
  storageLocationsById,
  storageTypesById,
  storageLocationWarehouses,
  storageTypeWarehouses,
  binWarehouses,
  storageLocationsForType,
  storageLocationsForBin,
  storageTypesForBin,
  plantForm,
  warehouseForm,
  storageLocationForm,
  storageTypeForm,
  binForm,
  purchaseOrderForm,
  emptyPlantForm,
  emptyWarehouseForm,
  emptyStorageLocationForm,
  emptyStorageTypeForm,
  emptyBinForm,
  setPlantForm,
  setWarehouseForm,
  setStorageLocationForm,
  setStorageTypeForm,
  setBinForm,
  setPurchaseOrderForm,
  onCreatePlant,
  onCreateWarehouse,
  onCreateStorageLocation,
  onCreateStorageType,
  onCreateBin,
  onCreatePurchaseOrder,
  onResetPurchaseOrderForm,
}: MasterSetupSectionProps) {
  const [activeTab, setActiveTab] = useState<MasterEntityTab>("plants");
  const [search, setSearch] = useState("");
  const [createDialog, setCreateDialog] = useState<CreateDialogKey | null>(null);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredPlants = useMemo(
    () =>
      sortedPlants.filter((plant) => {
        if (!normalizedSearch) return true;
        return (
          plant.code.toLowerCase().includes(normalizedSearch) ||
          plant.name.toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, sortedPlants],
  );

  const filteredWarehouses = useMemo(
    () =>
      sortedWarehouses.filter((warehouse) => {
        if (!normalizedSearch) return true;
        const plant = plantsById.get(warehouse.plant_id);
        return (
          warehouse.warehouse_code.toLowerCase().includes(normalizedSearch) ||
          warehouse.warehouse_name.toLowerCase().includes(normalizedSearch) ||
          (warehouse.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch) ||
          (plant?.name ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedWarehouses],
  );

  const filteredStorageLocations = useMemo(
    () =>
      sortedStorageLocations.filter((location) => {
        if (!normalizedSearch) return true;
        const warehouse = warehousesById.get(location.warehouse_id);
        const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
        return (
          location.storage_location_code.toLowerCase().includes(normalizedSearch) ||
          location.storage_location_name.toLowerCase().includes(normalizedSearch) ||
          (location.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedStorageLocations, warehousesById],
  );

  const filteredStorageTypes = useMemo(
    () =>
      sortedStorageTypes.filter((type) => {
        if (!normalizedSearch) return true;
        const location = storageLocationsById.get(type.storage_location_id);
        const warehouse = location ? warehousesById.get(location.warehouse_id) : undefined;
        const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
        return (
          type.storage_type_code.toLowerCase().includes(normalizedSearch) ||
          type.storage_type_name.toLowerCase().includes(normalizedSearch) ||
          (type.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (location?.storage_location_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedStorageTypes, storageLocationsById, warehousesById],
  );

  const filteredBins = useMemo(
    () =>
      sortedBins.filter((bin) => {
        if (!normalizedSearch) return true;
        const { storageType, storageLocation, warehouse, plant } = resolveBinHierarchy(
          bin,
          storageTypesById,
          storageLocationsById,
          warehousesById,
          plantsById,
        );
        return (
          bin.bin_code.toLowerCase().includes(normalizedSearch) ||
          bin.bin_name.toLowerCase().includes(normalizedSearch) ||
          (bin.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (storageType?.storage_type_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedBins, storageLocationsById, storageTypesById, warehousesById],
  );

  function openCreateDialog(entity: CreateDialogKey) {
    clearCreateForm(entity);
    setCreateDialog(entity);
  }

  function closeCreateDialog() {
    setCreateDialog(null);
  }

  async function submitCreate(entity: CreateDialogKey) {
    let success = false;
    switch (entity) {
      case "plants":
        success = await onCreatePlant();
        break;
      case "warehouses":
        success = await onCreateWarehouse();
        break;
      case "storage-locations":
        success = await onCreateStorageLocation();
        break;
      case "storage-types":
        success = await onCreateStorageType();
        break;
      case "destination-bins":
        success = await onCreateBin();
        break;
    }
    if (success) {
      closeCreateDialog();
    }
  }

  function clearCreateForm(entity: CreateDialogKey) {
    switch (entity) {
      case "plants":
        setPlantForm(emptyPlantForm);
        break;
      case "warehouses":
        setWarehouseForm(emptyWarehouseForm);
        break;
      case "storage-locations":
        setStorageLocationForm(emptyStorageLocationForm);
        break;
      case "storage-types":
        setStorageTypeForm(emptyStorageTypeForm);
        break;
      case "destination-bins":
        setBinForm(emptyBinForm);
        break;
    }
  }

  const entityMeta: Record<
    Exclude<MasterEntityTab, "purchase-orders">,
    {
      title: string;
      description: string;
      searchPlaceholder: string;
      createLabel: string;
      total: number;
      filtered: number;
    }
  > = {
    plants: {
      title: "Plants",
      description: "Manufacturing or distribution plants that own warehouse structures.",
      searchPlaceholder: "Search plant code or name",
      createLabel: "Create plant",
      total: sortedPlants.length,
      filtered: filteredPlants.length,
    },
    warehouses: {
      title: "Warehouses",
      description: "Physical warehouses linked to a plant.",
      searchPlaceholder: "Search warehouse, plant, or description",
      createLabel: "Create warehouse",
      total: sortedWarehouses.length,
      filtered: filteredWarehouses.length,
    },
    "storage-locations": {
      title: "Storage locations",
      description: "Logical storage areas inside a warehouse.",
      searchPlaceholder: "Search location, warehouse, or plant",
      createLabel: "Create storage location",
      total: sortedStorageLocations.length,
      filtered: filteredStorageLocations.length,
    },
    "storage-types": {
      title: "Storage types",
      description: "Bin groupings or zones within a storage location.",
      searchPlaceholder: "Search type, location, or warehouse",
      createLabel: "Create storage type",
      total: sortedStorageTypes.length,
      filtered: filteredStorageTypes.length,
    },
    "destination-bins": {
      title: "Destination bins",
      description: "Executable bin destinations used for putaway and stock placement.",
      searchPlaceholder: "Search bin, type, location, or plant",
      createLabel: "Create destination bin",
      total: sortedBins.length,
      filtered: filteredBins.length,
    },
  };

  return (
    <>
      <KpiGrid>
        <KpiCard
          label="Plants"
          value={plants.length.toLocaleString()}
          icon={Factory}
          accent={activeTab === "plants"}
          onClick={() => setActiveTab("plants")}
        />
        <KpiCard
          label="Warehouses"
          value={warehouses.length.toLocaleString()}
          icon={Warehouse}
          accent={activeTab === "warehouses"}
          onClick={() => setActiveTab("warehouses")}
        />
        <KpiCard
          label="Storage locations"
          value={storageLocations.length.toLocaleString()}
          icon={MapPin}
          accent={activeTab === "storage-locations"}
          onClick={() => setActiveTab("storage-locations")}
        />
        <KpiCard
          label="Storage types"
          value={storageTypes.length.toLocaleString()}
          icon={Package}
          accent={activeTab === "storage-types"}
          onClick={() => setActiveTab("storage-types")}
        />
        <KpiCard
          label="Destination bins"
          value={bins.length.toLocaleString()}
          icon={Boxes}
          accent={activeTab === "destination-bins"}
          onClick={() => setActiveTab("destination-bins")}
        />
        <KpiCard
          label="Purchase orders"
          value={purchaseOrders.length.toLocaleString()}
          icon={ShoppingCart}
          accent={activeTab === "purchase-orders"}
          onClick={() => setActiveTab("purchase-orders")}
        />
      </KpiGrid>

      <WorkspaceTabs
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value as MasterEntityTab);
          setSearch("");
        }}
        className="min-h-0 flex-1"
      >
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="plants">Plants</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="warehouses">Warehouses</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="storage-locations">Storage locations</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="storage-types">Storage types</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="destination-bins">Destination bins</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="purchase-orders">Purchase orders</WorkspaceTabsTrigger>
        </WorkspaceTabsList>

        <WorkspaceTabsContent value="plants" className="pt-4">
          <AdminDataTable title={entityMeta.plants.title} description={entityMeta.plants.description}>
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.plants.searchPlaceholder}
              filteredCount={entityMeta.plants.filtered}
              totalCount={entityMeta.plants.total}
              createLabel={entityMeta.plants.createLabel}
              onCreate={() => openCreateDialog("plants")}
            />
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Created</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredPlants.length ? (
                  filteredPlants.map((plant) => (
                    <AdminTableBodyRow key={plant.id} interactive={false}>
                      <AdminTableCell className={compactCellClass}>{plant.code}</AdminTableCell>
                      <AdminTableCell className={compactCellClass}>{plant.name}</AdminTableCell>
                      <AdminTableCell className={compactCellClass}>{formatDate(plant.created_at)}</AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={3}>
                    {sortedPlants.length ? "No plants match your search." : "No plants created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="warehouses" className="pt-4">
          <AdminDataTable title={entityMeta.warehouses.title} description={entityMeta.warehouses.description}>
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.warehouses.searchPlaceholder}
              filteredCount={entityMeta.warehouses.filtered}
              totalCount={entityMeta.warehouses.total}
              createLabel={entityMeta.warehouses.createLabel}
              onCreate={() => openCreateDialog("warehouses")}
            />
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Description</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredWarehouses.length ? (
                  filteredWarehouses.map((warehouse) => (
                    <AdminTableBodyRow key={warehouse.id} interactive={false}>
                      <AdminTableCell className={compactCellClass}>{warehouse.warehouse_code}</AdminTableCell>
                      <AdminTableCell className={compactCellClass}>{warehouse.warehouse_name}</AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {plantsById.get(warehouse.plant_id)?.code ?? "-"}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>{warehouse.description ?? "—"}</AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <AdminStatusBadge active={warehouse.is_active} />
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={5}>
                    {sortedWarehouses.length ? "No warehouses match your search." : "No warehouses created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="storage-locations" className="pt-4">
          <AdminDataTable
            title={entityMeta["storage-locations"].title}
            description={entityMeta["storage-locations"].description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta["storage-locations"].searchPlaceholder}
              filteredCount={entityMeta["storage-locations"].filtered}
              totalCount={entityMeta["storage-locations"].total}
              createLabel={entityMeta["storage-locations"].createLabel}
              onCreate={() => openCreateDialog("storage-locations")}
            />
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Description</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredStorageLocations.length ? (
                  filteredStorageLocations.map((location) => {
                    const warehouse = warehousesById.get(location.warehouse_id);
                    const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
                    return (
                      <AdminTableBodyRow key={location.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>{location.storage_location_code}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{location.storage_location_name}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{warehouse?.warehouse_code ?? "-"}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{plant?.code ?? "-"}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{location.description ?? "—"}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={location.is_active} />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={6}>
                    {sortedStorageLocations.length
                      ? "No storage locations match your search."
                      : "No storage locations created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="storage-types" className="pt-4">
          <AdminDataTable title={entityMeta["storage-types"].title} description={entityMeta["storage-types"].description}>
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta["storage-types"].searchPlaceholder}
              filteredCount={entityMeta["storage-types"].filtered}
              totalCount={entityMeta["storage-types"].total}
              createLabel={entityMeta["storage-types"].createLabel}
              onCreate={() => openCreateDialog("storage-types")}
            />
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Storage location</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredStorageTypes.length ? (
                  filteredStorageTypes.map((type) => {
                    const location = storageLocationsById.get(type.storage_location_id);
                    const warehouse = location ? warehousesById.get(location.warehouse_id) : undefined;
                    const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
                    return (
                      <AdminTableBodyRow key={type.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>{type.storage_type_code}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{type.storage_type_name}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {location?.storage_location_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{warehouse?.warehouse_code ?? "-"}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{plant?.code ?? "-"}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={type.is_active} />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={6}>
                    {sortedStorageTypes.length ? "No storage types match your search." : "No storage types created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="destination-bins" className="pt-4">
          <AdminDataTable
            title={entityMeta["destination-bins"].title}
            description={entityMeta["destination-bins"].description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta["destination-bins"].searchPlaceholder}
              filteredCount={entityMeta["destination-bins"].filtered}
              totalCount={entityMeta["destination-bins"].total}
              createLabel={entityMeta["destination-bins"].createLabel}
              onCreate={() => openCreateDialog("destination-bins")}
            />
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Bin</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Storage type</AdminTableHeadCell>
                  <AdminTableHeadCell>Storage location</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredBins.length ? (
                  filteredBins.map((bin) => {
                    const { storageType, storageLocation, warehouse, plant } = resolveBinHierarchy(
                      bin,
                      storageTypesById,
                      storageLocationsById,
                      warehousesById,
                      plantsById,
                    );
                    return (
                      <AdminTableBodyRow key={bin.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>{bin.bin_code}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{bin.bin_name}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {storageType?.storage_type_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {storageLocation?.storage_location_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{warehouse?.warehouse_code ?? "-"}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>{plant?.code ?? "-"}</AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={bin.is_active} />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={7}>
                    {sortedBins.length ? "No destination bins match your search." : "No destination bins created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="purchase-orders" className="pt-4">
          <PurchaseOrderMasterSection
            working={working}
            purchaseOrders={purchaseOrders}
            purchaseOrderFormOptions={purchaseOrderFormOptions}
            purchaseOrderForm={purchaseOrderForm}
            setPurchaseOrderForm={setPurchaseOrderForm}
            onCreatePurchaseOrder={onCreatePurchaseOrder}
            onResetPurchaseOrderForm={onResetPurchaseOrderForm}
          />
        </WorkspaceTabsContent>
      </WorkspaceTabs>

      <MasterCreateDialog
        open={createDialog === "plants"}
        onOpenChange={(open) => (open ? setCreateDialog("plants") : closeCreateDialog())}
        title="Create plant"
        description="Add a new plant to the warehouse hierarchy."
        submitLabel="Create plant"
        submitting={working === "create-plant"}
        onSubmit={() => void submitCreate("plants")}
        onClear={() => clearCreateForm("plants")}
      >
        <MasterFormGrid>
          <MasterField label="Plant code">
            <input
              className={masterInputClass}
              value={plantForm.code}
              onChange={(event) => setPlantForm((current) => ({ ...current, code: event.target.value }))}
            />
          </MasterField>
          <MasterField label="Plant name">
            <input
              className={masterInputClass}
              value={plantForm.name}
              onChange={(event) => setPlantForm((current) => ({ ...current, name: event.target.value }))}
            />
          </MasterField>
        </MasterFormGrid>
      </MasterCreateDialog>

      <MasterCreateDialog
        open={createDialog === "warehouses"}
        onOpenChange={(open) => (open ? setCreateDialog("warehouses") : closeCreateDialog())}
        title="Create warehouse"
        description="Link a warehouse to an existing plant."
        submitLabel="Create warehouse"
        submitting={working === "create-warehouse"}
        onSubmit={() => void submitCreate("warehouses")}
        onClear={() => clearCreateForm("warehouses")}
      >
        <MasterFormGrid>
          <MasterField label="Plant" className="md:col-span-2">
            <MasterFieldSelect
              showLabelOnly
              value={warehouseForm.plant_id}
              onValueChange={(value) => setWarehouseForm((current) => ({ ...current, plant_id: value }))}
              options={plantSelectOptions(sortedPlants)}
            />
          </MasterField>
          <MasterField label="Warehouse code">
            <input
              className={masterInputClass}
              value={warehouseForm.warehouse_code}
              onChange={(event) =>
                setWarehouseForm((current) => ({ ...current, warehouse_code: event.target.value }))
              }
            />
          </MasterField>
          <MasterField label="Warehouse name">
            <input
              className={masterInputClass}
              value={warehouseForm.warehouse_name}
              onChange={(event) =>
                setWarehouseForm((current) => ({ ...current, warehouse_name: event.target.value }))
              }
            />
          </MasterField>
          <MasterField label="Description" className="md:col-span-2">
            <input
              className={masterInputClass}
              value={warehouseForm.description}
              onChange={(event) =>
                setWarehouseForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          </MasterField>
        </MasterFormGrid>
      </MasterCreateDialog>

      <MasterCreateDialog
        open={createDialog === "storage-locations"}
        onOpenChange={(open) => (open ? setCreateDialog("storage-locations") : closeCreateDialog())}
        title="Create storage location"
        description="Define a storage area inside a warehouse."
        submitLabel="Create storage location"
        submitting={working === "create-storage-location"}
        onSubmit={() => void submitCreate("storage-locations")}
        onClear={() => clearCreateForm("storage-locations")}
      >
        <MasterFormGrid>
          <MasterField label="Plant">
            <MasterFieldSelect
              showLabelOnly
              value={storageLocationForm.plant_id}
              onValueChange={(value) =>
                setStorageLocationForm((current) => ({
                  ...current,
                  plant_id: value,
                  warehouse_id: "",
                }))
              }
              options={plantSelectOptions(sortedPlants)}
            />
          </MasterField>
          <MasterField label="Warehouse">
            <MasterFieldSelect
              showLabelOnly
              value={storageLocationForm.warehouse_id}
              onValueChange={(value) =>
                setStorageLocationForm((current) => ({ ...current, warehouse_id: value }))
              }
              options={warehouseSelectOptions(storageLocationWarehouses)}
              disabled={!storageLocationForm.plant_id}
            />
          </MasterField>
          <MasterField label="Storage location code">
            <input
              className={masterInputClass}
              value={storageLocationForm.storage_location_code}
              onChange={(event) =>
                setStorageLocationForm((current) => ({
                  ...current,
                  storage_location_code: event.target.value,
                }))
              }
            />
          </MasterField>
          <MasterField label="Storage location name">
            <input
              className={masterInputClass}
              value={storageLocationForm.storage_location_name}
              onChange={(event) =>
                setStorageLocationForm((current) => ({
                  ...current,
                  storage_location_name: event.target.value,
                }))
              }
            />
          </MasterField>
          <MasterField label="Description" className="md:col-span-2">
            <input
              className={masterInputClass}
              value={storageLocationForm.description}
              onChange={(event) =>
                setStorageLocationForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          </MasterField>
        </MasterFormGrid>
      </MasterCreateDialog>

      <MasterCreateDialog
        open={createDialog === "storage-types"}
        onOpenChange={(open) => (open ? setCreateDialog("storage-types") : closeCreateDialog())}
        title="Create storage type"
        description="Group bins within a storage location."
        submitLabel="Create storage type"
        submitting={working === "create-storage-type"}
        onSubmit={() => void submitCreate("storage-types")}
        onClear={() => clearCreateForm("storage-types")}
      >
        <MasterFormGrid>
          <MasterField label="Plant">
            <MasterFieldSelect
              showLabelOnly
              value={storageTypeForm.plant_id}
              onValueChange={(value) =>
                setStorageTypeForm((current) => ({
                  ...current,
                  plant_id: value,
                  warehouse_id: "",
                  storage_location_id: "",
                }))
              }
              options={plantSelectOptions(sortedPlants)}
            />
          </MasterField>
          <MasterField label="Warehouse">
            <MasterFieldSelect
              showLabelOnly
              value={storageTypeForm.warehouse_id}
              onValueChange={(value) =>
                setStorageTypeForm((current) => ({
                  ...current,
                  warehouse_id: value,
                  storage_location_id: "",
                }))
              }
              options={warehouseSelectOptions(storageTypeWarehouses)}
              disabled={!storageTypeForm.plant_id}
            />
          </MasterField>
          <MasterField label="Storage location" className="md:col-span-2">
            <MasterFieldSelect
              showLabelOnly
              value={storageTypeForm.storage_location_id}
              onValueChange={(value) =>
                setStorageTypeForm((current) => ({ ...current, storage_location_id: value }))
              }
              options={storageLocationSelectOptions(storageLocationsForType)}
              disabled={!storageTypeForm.warehouse_id}
            />
          </MasterField>
          <MasterField label="Storage type code">
            <input
              className={masterInputClass}
              value={storageTypeForm.storage_type_code}
              onChange={(event) =>
                setStorageTypeForm((current) => ({ ...current, storage_type_code: event.target.value }))
              }
            />
          </MasterField>
          <MasterField label="Storage type name">
            <input
              className={masterInputClass}
              value={storageTypeForm.storage_type_name}
              onChange={(event) =>
                setStorageTypeForm((current) => ({ ...current, storage_type_name: event.target.value }))
              }
            />
          </MasterField>
          <MasterField label="Description" className="md:col-span-2">
            <input
              className={masterInputClass}
              value={storageTypeForm.description}
              onChange={(event) =>
                setStorageTypeForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          </MasterField>
        </MasterFormGrid>
      </MasterCreateDialog>

      <MasterCreateDialog
        open={createDialog === "destination-bins"}
        onOpenChange={(open) => (open ? setCreateDialog("destination-bins") : closeCreateDialog())}
        title="Create destination bin"
        description="Add an executable bin destination for warehouse operations."
        submitLabel="Create destination bin"
        submitting={working === "create-bin"}
        onSubmit={() => void submitCreate("destination-bins")}
        onClear={() => clearCreateForm("destination-bins")}
      >
        <MasterFormGrid>
          <MasterField label="Plant">
            <MasterFieldSelect
              showLabelOnly
              value={binForm.plant_id}
              onValueChange={(value) =>
                setBinForm((current) => ({
                  ...current,
                  plant_id: value,
                  warehouse_id: "",
                  storage_location_id: "",
                  storage_type_id: "",
                }))
              }
              options={plantSelectOptions(sortedPlants)}
            />
          </MasterField>
          <MasterField label="Warehouse">
            <MasterFieldSelect
              showLabelOnly
              value={binForm.warehouse_id}
              onValueChange={(value) =>
                setBinForm((current) => ({
                  ...current,
                  warehouse_id: value,
                  storage_location_id: "",
                  storage_type_id: "",
                }))
              }
              options={warehouseSelectOptions(binWarehouses)}
              disabled={!binForm.plant_id}
            />
          </MasterField>
          <MasterField label="Storage location">
            <MasterFieldSelect
              showLabelOnly
              value={binForm.storage_location_id}
              onValueChange={(value) =>
                setBinForm((current) => ({
                  ...current,
                  storage_location_id: value,
                  storage_type_id: "",
                }))
              }
              options={storageLocationSelectOptions(storageLocationsForBin)}
              disabled={!binForm.warehouse_id}
            />
          </MasterField>
          <MasterField label="Storage type">
            <MasterFieldSelect
              showLabelOnly
              value={binForm.storage_type_id}
              onValueChange={(value) => setBinForm((current) => ({ ...current, storage_type_id: value }))}
              options={storageTypeSelectOptions(storageTypesForBin)}
              disabled={!binForm.storage_location_id}
            />
          </MasterField>
          <MasterField label="Destination bin code">
            <input
              className={masterInputClass}
              value={binForm.bin_code}
              onChange={(event) => setBinForm((current) => ({ ...current, bin_code: event.target.value }))}
            />
          </MasterField>
          <MasterField label="Destination bin name">
            <input
              className={masterInputClass}
              value={binForm.bin_name}
              onChange={(event) => setBinForm((current) => ({ ...current, bin_name: event.target.value }))}
            />
          </MasterField>
          <MasterField label="Description" className="md:col-span-2">
            <input
              className={masterInputClass}
              value={binForm.description}
              onChange={(event) => setBinForm((current) => ({ ...current, description: event.target.value }))}
            />
          </MasterField>
        </MasterFormGrid>
      </MasterCreateDialog>
    </>
  );
}
