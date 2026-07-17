import { useMemo, useState } from "react";
import {
  Boxes,
  Factory,
  MapPin,
  ShoppingCart,
  Warehouse,
  Cpu,
  Layers,
} from "lucide-react";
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

import { PurchaseOrderMasterSection } from "./purchase-order-master-section";

import { MasterEntityToolbar } from "../components/master-entity-ui";
import { MasterEntityQrAction } from "../components/master-entity-qr-action";
import { MasterEntityQrDialog } from "../components/master-entity-qr-dialog";
import { MasterSetupCreateDialog } from "../components/master-setup-create-dialog";

const compactCellClass = "py-2.5";

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}

function resolveBinHierarchy(
  bin,
  storageLocationsById,
  warehousesById,
  plantsById,
  stationsById,
  racksById,
  levelsById,
) {
  const level = bin.level_id ? levelsById.get(bin.level_id) : undefined;
  const rack = level ? racksById.get(level.rack_id) : undefined;
  const station = rack ? stationsById.get(rack.station_id) : undefined;
  const storageLocation = station
    ? storageLocationsById.get(station.storage_location_id)
    : undefined;
  const warehouse = storageLocation
    ? warehousesById.get(storageLocation.warehouse_id)
    : undefined;
  const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
  return { storageLocation, warehouse, plant, station, rack, level };
}

function resolveStationHierarchy(
  station,
  storageLocationsById,
  warehousesById,
  plantsById,
) {
  const storageLocation = storageLocationsById.get(station.storage_location_id);
  const warehouse = storageLocation
    ? warehousesById.get(storageLocation.warehouse_id)
    : undefined;
  const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
  return { storageLocation, warehouse, plant };
}

function resolveRackHierarchy(
  rack,
  stationsById,
  storageLocationsById,
  warehousesById,
  plantsById,
) {
  const station = stationsById.get(rack.station_id);
  const storageLocation = station
    ? storageLocationsById.get(station.storage_location_id)
    : undefined;
  const warehouse = storageLocation
    ? warehousesById.get(storageLocation.warehouse_id)
    : undefined;
  const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
  return { station, storageLocation, warehouse, plant };
}

function resolveLevelHierarchy(
  level,
  racksById,
  stationsById,
  storageLocationsById,
  warehousesById,
  plantsById,
) {
  const rack = racksById.get(level.rack_id);
  const station = rack ? stationsById.get(rack.station_id) : undefined;
  const storageLocation = station
    ? storageLocationsById.get(station.storage_location_id)
    : undefined;
  const warehouse = storageLocation
    ? warehousesById.get(storageLocation.warehouse_id)
    : undefined;
  const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
  return { rack, station, storageLocation, warehouse, plant };
}

export function MasterSetupSection({
  working,
  plants,
  warehouses,
  storageLocations,
  bins,
  stations,
  racks,
  levels,
  purchaseOrders,
  purchaseOrderFormOptions,
  sortedPlants,
  sortedWarehouses,
  sortedStorageLocations,
  sortedStations,
  sortedRacks,
  sortedLevels,
  sortedBins,
  plantsById,
  warehousesById,
  storageLocationsById,
  stationsById,
  racksById,
  levelsById,
  storageLocationWarehouses,
  stationWarehouses,
  rackWarehouses,
  binWarehouses,
  storageLocationsForStation,
  storageLocationsForRack,
  storageLocationsForLevel,
  storageLocationsForBin,
  stationsForRack,
  stationsForLevel,
  stationsForBin,
  racksForLevel,
  racksForBin,
  levelsForBin,
  plantForm,
  warehouseForm,
  storageLocationForm,
  stationForm,
  rackForm,
  levelForm,
  binForm,
  purchaseOrderForm,
  emptyPlantForm,
  emptyWarehouseForm,
  emptyStorageLocationForm,
  emptyStationForm,
  emptyRackForm,
  emptyLevelForm,
  emptyBinForm,
  setPlantForm,
  setWarehouseForm,
  setStorageLocationForm,
  setStationForm,
  setRackForm,
  setLevelForm,
  setBinForm,
  setPurchaseOrderForm,
  onCreatePlant,
  onCreateWarehouse,
  onCreateStorageLocation,
  onCreateStation,
  onCreateRack,
  onCreateLevel,
  onCreateBin,
  onCreatePurchaseOrder,
  onResetPurchaseOrderForm,
}) {
  const [activeTab, setActiveTab] = useState("plants");
  const [search, setSearch] = useState("");
  const [createDialog, setCreateDialog] = useState(null);
  const [qrTarget, setQrTarget] = useState(null);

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
          (warehouse.description ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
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
        const plant = warehouse
          ? plantsById.get(warehouse.plant_id)
          : undefined;
        return (
          location.storage_location_code
            .toLowerCase()
            .includes(normalizedSearch) ||
          location.storage_location_name
            .toLowerCase()
            .includes(normalizedSearch) ||
          (location.description ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedStorageLocations, warehousesById],
  );

  const filteredBins = useMemo(
    () =>
      sortedBins.filter((bin) => {
        if (!normalizedSearch) return true;
        const {
          storageLocation,
          warehouse,
          plant,
          station,
          rack,
          level,
        } = resolveBinHierarchy(
          bin,
          storageLocationsById,
          warehousesById,
          plantsById,
          stationsById,
          racksById,
          levelsById,
        );
        return (
          bin.bin_code.toLowerCase().includes(normalizedSearch) ||
          bin.bin_name.toLowerCase().includes(normalizedSearch) ||
          (bin.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (station?.station_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (rack?.rack_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (level?.level_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [
      normalizedSearch,
      plantsById,
      sortedBins,
      storageLocationsById,
      warehousesById,
      stationsById,
      racksById,
      levelsById,
    ],
  );

  const filteredStations = useMemo(
    () =>
      sortedStations.filter((station) => {
        if (!normalizedSearch) return true;
        const { storageLocation, warehouse, plant } = resolveStationHierarchy(
          station,
          storageLocationsById,
          warehousesById,
          plantsById,
        );
        return (
          station.station_code.toLowerCase().includes(normalizedSearch) ||
          station.station_name.toLowerCase().includes(normalizedSearch) ||
          (station.description ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [
      normalizedSearch,
      plantsById,
      sortedStations,
      storageLocationsById,
      warehousesById,
    ],
  );

  const filteredRacks = useMemo(
    () =>
      sortedRacks.filter((rack) => {
        if (!normalizedSearch) return true;
        const { station, storageLocation, warehouse, plant } =
          resolveRackHierarchy(
            rack,
            stationsById,
            storageLocationsById,
            warehousesById,
            plantsById,
          );
        return (
          rack.rack_code.toLowerCase().includes(normalizedSearch) ||
          rack.rack_name.toLowerCase().includes(normalizedSearch) ||
          (rack.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (station?.station_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [
      normalizedSearch,
      plantsById,
      sortedRacks,
      stationsById,
      storageLocationsById,
      warehousesById,
    ],
  );

  const filteredLevels = useMemo(
    () =>
      sortedLevels.filter((level) => {
        if (!normalizedSearch) return true;
        const { rack, station, storageLocation, warehouse, plant } =
          resolveLevelHierarchy(
            level,
            racksById,
            stationsById,
            storageLocationsById,
            warehousesById,
            plantsById,
          );
        return (
          level.level_code.toLowerCase().includes(normalizedSearch) ||
          level.level_name.toLowerCase().includes(normalizedSearch) ||
          (level.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (rack?.rack_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (station?.station_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [
      normalizedSearch,
      plantsById,
      sortedLevels,
      racksById,
      stationsById,
      storageLocationsById,
      warehousesById,
    ],
  );

  function openCreateDialog(entity) {
    clearCreateForm(entity);
    setCreateDialog(entity);
  }

  function closeCreateDialog() {
    setCreateDialog(null);
  }

  async function submitCreate(entity) {
    let success = false;
    let createdQrTarget = null;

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
      case "stations": {
        const location = storageLocationsById.get(
          stationForm.storage_location_id,
        );
        createdQrTarget = {
          targetType: "STATION",
          code: stationForm.station_code.trim(),
          title: stationForm.station_name.trim(),
          storageLocationCode: location?.storage_location_code,
          subtitle: location?.storage_location_name,
        };
        success = await onCreateStation();
        break;
      }
      case "racks": {
        const stationObj = stationsById.get(rackForm.station_id);
        createdQrTarget = {
          targetType: "RACK",
          code: rackForm.rack_code.trim(),
          title: rackForm.rack_name.trim(),
          stationCode: stationObj?.station_code,
          subtitle: stationObj?.station_name,
        };
        success = await onCreateRack();
        break;
      }
      case "levels": {
        const rackObj = racksById.get(levelForm.rack_id);
        createdQrTarget = {
          targetType: "LEVEL",
          code: levelForm.level_code.trim(),
          title: levelForm.level_name.trim(),
          rackCode: rackObj?.rack_code,
          subtitle: rackObj?.rack_name,
        };
        success = await onCreateLevel();
        break;
      }
      case "destination-bins": {
        createdQrTarget = {
          targetType: "BIN",
          code: binForm.bin_code.trim(),
          title: binForm.bin_name.trim(),
        };
        success = await onCreateBin();
        break;
      }
    }

    if (success) {
      closeCreateDialog();
      if (createdQrTarget?.code) {
        setQrTarget(createdQrTarget);
      }
    }
  }

  function clearCreateForm(entity) {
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
      case "stations":
        setStationForm(emptyStationForm);
        break;
      case "racks":
        setRackForm(emptyRackForm);
        break;
      case "levels":
        setLevelForm(emptyLevelForm);
        break;
      case "destination-bins":
        setBinForm(emptyBinForm);
        break;
    }
  }

  const entityMeta = {
    plants: {
      title: "Plants",
      description:
        "Manufacturing or distribution plants that own warehouse structures.",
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
    stations: {
      title: "Stations",
      description: "Logical workstations inside a storage location.",
      searchPlaceholder: "Search station code, name, or description",
      createLabel: "Create station",
      total: sortedStations.length,
      filtered: filteredStations.length,
    },
    racks: {
      title: "Racks",
      description: "Rack units linked to specific stations.",
      searchPlaceholder: "Search rack code, name, or description",
      createLabel: "Create rack",
      total: sortedRacks.length,
      filtered: filteredRacks.length,
    },
    levels: {
      title: "Levels",
      description: "Levels or shelves within a rack.",
      searchPlaceholder: "Search level code, name, or description",
      createLabel: "Create level",
      total: sortedLevels.length,
      filtered: filteredLevels.length,
    },
    "destination-bins": {
      title: "Bins",
      description:
        "Executable bins used for putaway and stock placement.",
      searchPlaceholder: "Search bin, level, location, or plant",
      createLabel: "Create bin",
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
          label="Stations"
          value={stations.length.toLocaleString()}
          icon={Cpu}
          accent={activeTab === "stations"}
          onClick={() => setActiveTab("stations")}
        />

        <KpiCard
          label="Racks"
          value={racks.length.toLocaleString()}
          icon={Layers}
          accent={activeTab === "racks"}
          onClick={() => setActiveTab("racks")}
        />

        <KpiCard
          label="Levels"
          value={levels.length.toLocaleString()}
          icon={Layers}
          accent={activeTab === "levels"}
          onClick={() => setActiveTab("levels")}
        />

        <KpiCard
          label="Bins"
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
          setActiveTab(value);
          setSearch("");
        }}
        className="min-h-0 flex-1"
      >
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="plants">Plants</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="warehouses">
            Warehouses
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="storage-locations">
            Storage locations
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="stations">Stations</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="racks">Racks</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="levels">Levels</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="destination-bins">
            Bins
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="purchase-orders">
            Purchase orders
          </WorkspaceTabsTrigger>
        </WorkspaceTabsList>

        <WorkspaceTabsContent value="plants" className="pt-4">
          <AdminDataTable
            title={entityMeta.plants.title}
            description={entityMeta.plants.description}
          >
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
                      <AdminTableCell className={compactCellClass}>
                        {plant.code}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {plant.name}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {formatDate(plant.created_at)}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={3}>
                    {sortedPlants.length
                      ? "No plants match your search."
                      : "No plants created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="warehouses" className="pt-4">
          <AdminDataTable
            title={entityMeta.warehouses.title}
            description={entityMeta.warehouses.description}
          >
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
                      <AdminTableCell className={compactCellClass}>
                        {warehouse.warehouse_code}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {warehouse.warehouse_name}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {plantsById.get(warehouse.plant_id)?.code ?? "-"}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {warehouse.description ?? "—"}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <AdminStatusBadge active={warehouse.is_active} />
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={5}>
                    {sortedWarehouses.length
                      ? "No warehouses match your search."
                      : "No warehouses created yet."}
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
              searchPlaceholder={
                entityMeta["storage-locations"].searchPlaceholder
              }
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
                  <AdminTableHeadCell className="w-20 text-right">
                    QR
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredStorageLocations.length ? (
                  filteredStorageLocations.map((location) => {
                    const warehouse = warehousesById.get(location.warehouse_id);
                    const plant = warehouse
                      ? plantsById.get(warehouse.plant_id)
                      : undefined;
                    return (
                      <AdminTableBodyRow key={location.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>
                          {location.storage_location_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {location.storage_location_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {warehouse?.warehouse_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {plant?.code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {location.description ?? "—"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={location.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-right`}
                        >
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

        <WorkspaceTabsContent value="stations" className="pt-4">
          <AdminDataTable
            title={entityMeta.stations.title}
            description={entityMeta.stations.description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.stations.searchPlaceholder}
              filteredCount={entityMeta.stations.filtered}
              totalCount={entityMeta.stations.total}
              createLabel={entityMeta.stations.createLabel}
              onCreate={() => openCreateDialog("stations")}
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
                  <AdminTableHeadCell className="w-20 text-right">
                    QR
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredStations.length ? (
                  filteredStations.map((station) => {
                    const { storageLocation, warehouse, plant } =
                      resolveStationHierarchy(
                        station,
                        storageLocationsById,
                        warehousesById,
                        plantsById,
                      );
                    return (
                      <AdminTableBodyRow key={station.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>
                          {station.station_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {station.station_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {storageLocation?.storage_location_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {warehouse?.warehouse_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {plant?.code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={station.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-right`}
                        >
                          <MasterEntityQrAction
                            target={{
                              targetType: "STATION",
                              code: station.station_code,
                              title: station.station_name,
                              subtitle: storageLocation?.storage_location_code,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={7}>
                    {sortedStations.length
                      ? "No stations match your search."
                      : "No stations created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="racks" className="pt-4">
          <AdminDataTable
            title={entityMeta.racks.title}
            description={entityMeta.racks.description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.racks.searchPlaceholder}
              filteredCount={entityMeta.racks.filtered}
              totalCount={entityMeta.racks.total}
              createLabel={entityMeta.racks.createLabel}
              onCreate={() => openCreateDialog("racks")}
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Station</AdminTableHeadCell>
                  <AdminTableHeadCell>Storage location</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-20 text-right">
                    QR
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredRacks.length ? (
                  filteredRacks.map((rack) => {
                    const { station, storageLocation, warehouse, plant } =
                      resolveRackHierarchy(
                        rack,
                        stationsById,
                        storageLocationsById,
                        warehousesById,
                        plantsById,
                      );
                    return (
                      <AdminTableBodyRow key={rack.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>
                          {rack.rack_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {rack.rack_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {station?.station_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {storageLocation?.storage_location_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {warehouse?.warehouse_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {plant?.code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={rack.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-right`}
                        >
                          <MasterEntityQrAction
                            target={{
                              targetType: "RACK",
                              code: rack.rack_code,
                              title: rack.rack_name,
                              subtitle: station?.station_code,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={8}>
                    {sortedRacks.length
                      ? "No racks match your search."
                      : "No racks created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </WorkspaceTabsContent>

<WorkspaceTabsContent value="levels" className="pt-4">
          <AdminDataTable
            title={entityMeta.levels.title}
            description={entityMeta.levels.description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.levels.searchPlaceholder}
              filteredCount={entityMeta.levels.filtered}
              totalCount={entityMeta.levels.total}
              createLabel={entityMeta.levels.createLabel}
              onCreate={() => openCreateDialog("levels")}
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Rack</AdminTableHeadCell>
                  <AdminTableHeadCell>Storage location</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-20 text-right">
                    QR
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredLevels.length ? (
                  filteredLevels.map((level) => {
                    const { rack, storageLocation, warehouse, plant } =
                      resolveLevelHierarchy(
                        level,
                        racksById,
                        stationsById,
                        storageLocationsById,
                        warehousesById,
                        plantsById,
                      );
                    return (
                      <AdminTableBodyRow key={level.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>
                          {level.level_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {level.level_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {rack?.rack_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {storageLocation?.storage_location_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {warehouse?.warehouse_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {plant?.code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={level.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-right`}
                        >
                          <MasterEntityQrAction
                            target={{
                              targetType: "LEVEL",
                              code: level.level_code,
                              title: level.level_name,
                              subtitle: rack?.rack_code,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={8}>
                    {sortedLevels.length
                      ? "No levels match your search."
                      : "No levels created yet."}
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
              searchPlaceholder={
                entityMeta["destination-bins"].searchPlaceholder
              }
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
                  <AdminTableHeadCell>Storage location</AdminTableHeadCell>
                  <AdminTableHeadCell>Station</AdminTableHeadCell>
                  <AdminTableHeadCell>Rack</AdminTableHeadCell>
                  <AdminTableHeadCell>Level</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-20 text-right">
                    QR
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredBins.length ? (
                  filteredBins.map((bin) => {
                    const {
                      storageLocation,
                      warehouse,
                      plant,
                      station,
                      rack,
                      level,
                    } = resolveBinHierarchy(
                      bin,
                      storageLocationsById,
                      warehousesById,
                      plantsById,
                      stationsById,
                      racksById,
                      levelsById,
                    );
                    return (
                      <AdminTableBodyRow key={bin.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>
                          {bin.bin_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {bin.bin_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {storageLocation?.storage_location_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {station?.station_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {rack?.rack_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {level?.level_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {warehouse?.warehouse_code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {plant?.code ?? "-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={bin.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-right`}
                        >
                          <MasterEntityQrAction
                            target={{
                              targetType: "BIN",
                              code: bin.bin_code,
                              title: bin.bin_name,
                              subtitle: level?.level_code ?? rack?.rack_code,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={10}>
                    {sortedBins.length
                      ? "No bins match your search."
                      : "No bins created yet."}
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
        sortedWarehouses={sortedWarehouses}
        sortedStorageLocations={sortedStorageLocations}
        sortedStations={sortedStations}
        storageLocationWarehouses={storageLocationWarehouses}
        stationWarehouses={stationWarehouses}
        rackWarehouses={rackWarehouses}
        binWarehouses={binWarehouses}
        storageLocationsForStation={storageLocationsForStation}
        storageLocationsForRack={storageLocationsForRack}
        storageLocationsForLevel={storageLocationsForLevel}
        storageLocationsForBin={storageLocationsForBin}
        stationsForRack={stationsForRack}
        stationsForLevel={stationsForLevel}
        stationsForBin={stationsForBin}
        racksForLevel={racksForLevel}
        racksForBin={racksForBin}
        levelsForBin={levelsForBin}
        plantForm={plantForm}
        warehouseForm={warehouseForm}
        storageLocationForm={storageLocationForm}
        stationForm={stationForm}
        rackForm={rackForm}
        levelForm={levelForm}
        binForm={binForm}
        setPlantForm={setPlantForm}
        setWarehouseForm={setWarehouseForm}
        setStorageLocationForm={setStorageLocationForm}
        setStationForm={setStationForm}
        setRackForm={setRackForm}
        setLevelForm={setLevelForm}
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
