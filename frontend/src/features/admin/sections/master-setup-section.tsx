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
import { MasterEntityToolbar } from "../components/master-entity-ui";
import { MasterEntityQrAction } from "../components/master-entity-qr-action";
import { MasterEntityQrDialog } from "../components/master-entity-qr-dialog";
import {
  MasterSetupCreateDialog,
  type MasterCreateDialogKey,
} from "../components/master-setup-create-dialog";
import type { MasterEntityQrTarget } from "@/utils/master-entity-qr";

type MasterEntityTab =
  | "plants"
  | "warehouses"
  | "storage-locations"
  | "storage-types"
  | "destination-bins"
  | "purchase-orders";

type CreateDialogKey = MasterCreateDialogKey;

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
  const [qrTarget, setQrTarget] = useState<MasterEntityQrTarget | null>(null);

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
    let createdQrTarget: MasterEntityQrTarget | null = null;

    switch (entity) {
      case "plants":
        success = await onCreatePlant();
        break;
      case "warehouses":
        success = await onCreateWarehouse();
        break;
      case "storage-locations":
        createdQrTarget = {
          targetType: "STORAGE_LOCATION",
          code: storageLocationForm.storage_location_code.trim(),
          title: storageLocationForm.storage_location_name.trim(),
        };
        success = await onCreateStorageLocation();
        break;
      case "storage-types": {
        const location = storageLocationsById.get(storageTypeForm.storage_location_id);
        createdQrTarget = {
          targetType: "STORAGE_TYPE",
          code: storageTypeForm.storage_type_code.trim(),
          title: storageTypeForm.storage_type_name.trim(),
          storageLocationCode: location?.storage_location_code,
          subtitle: location?.storage_location_name,
        };
        success = await onCreateStorageType();
        break;
      }
      case "destination-bins":
        createdQrTarget = {
          targetType: "BIN",
          code: binForm.bin_code.trim(),
          title: binForm.bin_name.trim(),
        };
        success = await onCreateBin();
        break;
    }

    if (success) {
      closeCreateDialog();
      if (createdQrTarget?.code) {
        setQrTarget(createdQrTarget);
      }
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
                  <AdminTableHeadCell className="w-20 text-right">QR</AdminTableHeadCell>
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
                        <AdminTableCell className={`${compactCellClass} text-right`}>
                          <MasterEntityQrAction
                            target={{
                              targetType: "STORAGE_LOCATION",
                              code: location.storage_location_code,
                              title: location.storage_location_name,
                              subtitle: warehouse?.warehouse_code,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={7}>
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
                  <AdminTableHeadCell className="w-20 text-right">QR</AdminTableHeadCell>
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
                        <AdminTableCell className={`${compactCellClass} text-right`}>
                          <MasterEntityQrAction
                            target={{
                              targetType: "STORAGE_TYPE",
                              code: type.storage_type_code,
                              title: type.storage_type_name,
                              storageLocationCode: location?.storage_location_code,
                              subtitle: location?.storage_location_name,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={7}>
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
                  <AdminTableHeadCell className="w-20 text-right">QR</AdminTableHeadCell>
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
                        <AdminTableCell className={`${compactCellClass} text-right`}>
                          <MasterEntityQrAction
                            target={{
                              targetType: "BIN",
                              code: bin.bin_code,
                              title: bin.bin_name,
                              subtitle: storageType?.storage_type_code,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={8}>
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

      <MasterSetupCreateDialog
        activeDialog={createDialog}
        working={working}
        sortedPlants={sortedPlants}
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
        setPlantForm={setPlantForm}
        setWarehouseForm={setWarehouseForm}
        setStorageLocationForm={setStorageLocationForm}
        setStorageTypeForm={setStorageTypeForm}
        setBinForm={setBinForm}
        onOpenChange={(open) => {
          if (!open) {
            closeCreateDialog();
          }
        }}
        onSubmit={(entity) => void submitCreate(entity)}
        onCancel={(entity) => {
          clearCreateForm(entity);
          closeCreateDialog();
        }}
      />

      <MasterEntityQrDialog
        target={qrTarget}
        onOpenChange={(open) => {
          if (!open) {
            setQrTarget(null);
          }
        }}
      />
    </>
  );
}
