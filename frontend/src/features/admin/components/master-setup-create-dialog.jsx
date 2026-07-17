import { Input } from "@/components/ui/input";

import {
  MasterCreateDialog,
  MasterDialogForm,
  MasterDialogSection,
} from "../components/master-entity-ui";
import {
  MasterField,
  MasterFieldSelect,
  MasterFormGrid,
} from "../components/master-setup-ui";

const CREATE_DIALOG_META = {
  plants: {
    title: "Create plant",
    description:
      "Define a manufacturing or distribution plant for the warehouse hierarchy.",
    submitLabel: "Create plant",
    workingKey: "create-plant",
    size: "sm",
  },
  warehouses: {
    title: "Create warehouse",
    description: "Add a warehouse under an existing plant.",
    submitLabel: "Create warehouse",
    workingKey: "create-warehouse",
    size: "md",
  },
  "storage-locations": {
    title: "Create storage location",
    description: "Add a logical storage area inside a warehouse.",
    submitLabel: "Create storage location",
    workingKey: "create-storage-location",
    size: "md",
  },
  stations: {
    title: "Create station",
    description: "Add a logical workstation inside a storage location.",
    submitLabel: "Create station",
    workingKey: "create-station",
    size: "lg",
  },
  racks: {
    title: "Create rack",
    description: "Add a physical rack unit under a workstation.",
    submitLabel: "Create rack",
    workingKey: "create-rack",
    size: "lg",
  },
  levels: {
    title: "Create level",
    description: "Add a level to an existing rack.",
    submitLabel: "Create level",
    workingKey: "create-level",
    size: "lg",
  },
  "destination-bins": {
    title: "Create bin",
    description: "Add an executable bin used for putaway and stock placement.",
    submitLabel: "Create bin",
    workingKey: "create-bin",
    size: "xl",
  },
};

function stationSelectOptions(stations) {
  return [
    { value: "", label: "Select a station" },
    ...stations.map((station) => ({
      value: station.id,
      label: `${station.station_code} · ${station.station_name}`,
    })),
  ];
}

function rackSelectOptions(racks) {
  return [
    { value: "", label: "Select a rack" },
    ...racks.map((rack) => ({
      value: rack.id,
      label: `${rack.rack_code} · ${rack.rack_name}`,
    })),
  ];
}

function levelSelectOptions(levels) {
  return [
    { value: "", label: "Select a level" },
    ...levels.map((level) => ({
      value: level.id,
      label: `${level.level_code} · ${level.level_name}`,
    })),
  ];
}

function plantSelectOptions(plants) {
  return [
    { value: "", label: "Select a plant" },
    ...plants.map((plant) => ({
      value: String(plant.id),
      label: `${plant.code} · ${plant.name}`,
    })),
  ];
}

function warehouseSelectOptions(warehouses) {
  return [
    { value: "", label: "Select a warehouse" },
    ...warehouses.map((warehouse) => ({
      value: warehouse.id,
      label: `${warehouse.warehouse_code} · ${warehouse.warehouse_name}`,
    })),
  ];
}

function storageLocationSelectOptions(locations) {
  return [
    { value: "", label: "Select a storage location" },
    ...locations.map((location) => ({
      value: location.id,
      label: `${location.storage_location_code} · ${location.storage_location_name}`,
    })),
  ];
}

export function MasterSetupCreateDialog({
  activeDialog,
  working,
  sortedPlants,
  sortedWarehouses,
  sortedStorageLocations,
  sortedStations,
  storageLocationWarehouses,
  stationWarehouses,
  rackWarehouses,
  binWarehouses,
  storageLocationsForStation,
  storageLocationsForRack,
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
  setPlantForm,
  setWarehouseForm,
  setStorageLocationForm,
  setStationForm,
  setRackForm,
  setLevelForm,
  setBinForm,
  onOpenChange,
  onSubmit,
  onCancel,
}) {
  if (!activeDialog) {
    return null;
  }

  const meta = CREATE_DIALOG_META[activeDialog];

  return (
    <MasterCreateDialog
      open
      onOpenChange={onOpenChange}
      title={meta.title}
      description={meta.description}
      submitLabel={meta.submitLabel}
      submitting={working === meta.workingKey}
      size={meta.size}
      onSubmit={() => onSubmit(activeDialog)}
      onCancel={() => onCancel(activeDialog)}
    >
      {activeDialog === "plants" ? (
        <div className="space-y-4">
          <MasterField label="Plant code">
            <Input
              value={plantForm.code}
              onChange={(event) =>
                setPlantForm((current) => ({
                  ...current,
                  code: event.target.value,
                }))
              }
              placeholder="e.g. TAKEDA"
              autoFocus
            />
          </MasterField>
          <MasterField label="Plant name">
            <Input
              value={plantForm.name}
              onChange={(event) =>
                setPlantForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              placeholder="e.g. Takeda Manufacturing"
            />
          </MasterField>
        </div>
      ) : null}

      {activeDialog === "warehouses" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Plant assignment"
            description="Every warehouse belongs to one plant."
          >
            <MasterField label="Plant">
              <MasterFieldSelect
                showLabelOnly
                value={warehouseForm.plant_id}
                onValueChange={(value) =>
                  setWarehouseForm((current) => ({
                    ...current,
                    plant_id: value,
                  }))
                }
                options={plantSelectOptions(sortedPlants)}
              />
            </MasterField>
          </MasterDialogSection>
          <MasterDialogSection title="Warehouse details">
            <MasterFormGrid>
              <MasterField label="Warehouse code">
                <Input
                  value={warehouseForm.warehouse_code}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. WMSD-WH1"
                />
              </MasterField>
              <MasterField label="Warehouse name">
                <Input
                  value={warehouseForm.warehouse_name}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Main warehouse"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={warehouseForm.description}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Optional notes"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "storage-locations" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Hierarchy"
            description="Select the plant and warehouse that own this storage location."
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
                    setStorageLocationForm((current) => ({
                      ...current,
                      warehouse_id: value,
                    }))
                  }
                  options={warehouseSelectOptions(storageLocationWarehouses)}
                  disabled={!storageLocationForm.plant_id}
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
          <MasterDialogSection title="Storage location details">
            <MasterFormGrid>
              <MasterField label="Storage location code">
                <Input
                  value={storageLocationForm.storage_location_code}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      storage_location_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. WMSD-SL1"
                />
              </MasterField>
              <MasterField label="Storage location name">
                <Input
                  value={storageLocationForm.storage_location_name}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      storage_location_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Bulk storage"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={storageLocationForm.description}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Optional notes"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "stations" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Hierarchy"
            description="Stations are created inside a plant, warehouse, and storage location."
          >
            <MasterFormGrid>
              <MasterField label="Plant">
                <MasterFieldSelect
                  showLabelOnly
                  value={stationForm.plant_id}
                  onValueChange={(value) =>
                    setStationForm((current) => ({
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
                  value={stationForm.warehouse_id}
                  onValueChange={(value) =>
                    setStationForm((current) => ({
                      ...current,
                      warehouse_id: value,
                      storage_location_id: "",
                    }))
                  }
                  options={warehouseSelectOptions(stationWarehouses)}
                  disabled={!stationForm.plant_id}
                />
              </MasterField>
              <MasterField label="Storage location" className="md:col-span-2">
                <MasterFieldSelect
                  showLabelOnly
                  value={stationForm.storage_location_id}
                  onValueChange={(value) =>
                    setStationForm((current) => ({
                      ...current,
                      storage_location_id: value,
                    }))
                  }
                  options={storageLocationSelectOptions(
                    storageLocationsForStation,
                  )}
                  disabled={!stationForm.warehouse_id}
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
          <MasterDialogSection title="Station details">
            <MasterFormGrid>
              <MasterField label="Station code">
                <Input
                  value={stationForm.station_code}
                  onChange={(event) =>
                    setStationForm((current) => ({
                      ...current,
                      station_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. STATION-1"
                />
              </MasterField>
              <MasterField label="Station name">
                <Input
                  value={stationForm.station_name}
                  onChange={(event) =>
                    setStationForm((current) => ({
                      ...current,
                      station_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Workstation 1"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={stationForm.description}
                  onChange={(event) =>
                    setStationForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Optional notes"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "racks" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Hierarchy"
            description="Racks are created inside a plant, warehouse, storage location, and station."
          >
            <MasterFormGrid>
              <MasterField label="Plant">
                <MasterFieldSelect
                  showLabelOnly
                  value={rackForm.plant_id}
                  onValueChange={(value) =>
                    setRackForm((current) => ({
                      ...current,
                      plant_id: value,
                      warehouse_id: "",
                      storage_location_id: "",
                      station_id: "",
                    }))
                  }
                  options={plantSelectOptions(sortedPlants)}
                />
              </MasterField>
              <MasterField label="Warehouse">
                <MasterFieldSelect
                  showLabelOnly
                  value={rackForm.warehouse_id}
                  onValueChange={(value) =>
                    setRackForm((current) => ({
                      ...current,
                      warehouse_id: value,
                      storage_location_id: "",
                      station_id: "",
                    }))
                  }
                  options={warehouseSelectOptions(rackWarehouses)}
                  disabled={!rackForm.plant_id}
                />
              </MasterField>
              <MasterField label="Storage location">
                <MasterFieldSelect
                  showLabelOnly
                  value={rackForm.storage_location_id}
                  onValueChange={(value) =>
                    setRackForm((current) => ({
                      ...current,
                      storage_location_id: value,
                      station_id: "",
                    }))
                  }
                  options={storageLocationSelectOptions(
                    storageLocationsForRack,
                  )}
                  disabled={!rackForm.warehouse_id}
                />
              </MasterField>
              <MasterField label="Station">
                <MasterFieldSelect
                  showLabelOnly
                  value={rackForm.station_id}
                  onValueChange={(value) =>
                    setRackForm((current) => ({
                      ...current,
                      station_id: value,
                    }))
                  }
                  options={stationSelectOptions(stationsForRack)}
                  disabled={!rackForm.storage_location_id}
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
          <MasterDialogSection title="Rack details">
            <MasterFormGrid>
              <MasterField label="Rack code">
                <Input
                  value={rackForm.rack_code}
                  onChange={(event) =>
                    setRackForm((current) => ({
                      ...current,
                      rack_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. RACK-1"
                />
              </MasterField>
              <MasterField label="Rack name">
                <Input
                  value={rackForm.rack_name}
                  onChange={(event) =>
                    setRackForm((current) => ({
                      ...current,
                      rack_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Rack unit 1"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={rackForm.description}
                  onChange={(event) =>
                    setRackForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Optional notes"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

{activeDialog === "levels" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Hierarchy"
            description="Levels are created inside a rack."
          >
            <MasterFormGrid>
              <MasterField label="Plant">
                <MasterFieldSelect
                  showLabelOnly
                  value={levelForm.plant_id}
                  onValueChange={(value) =>
                    setLevelForm((current) => ({
                      ...current,
                      plant_id: value,
                      warehouse_id: "",
                      storage_location_id: "",
                      station_id: "",
                      rack_id: "",
                    }))
                  }
                  options={plantSelectOptions(sortedPlants)}
                />
              </MasterField>
              <MasterField label="Warehouse">
                <MasterFieldSelect
                  showLabelOnly
                  value={levelForm.warehouse_id}
                  onValueChange={(value) =>
                    setLevelForm((current) => ({
                      ...current,
                      warehouse_id: value,
                      storage_location_id: "",
                      station_id: "",
                      rack_id: "",
                    }))
                  }
                  options={warehouseSelectOptions(rackWarehouses)}
                  disabled={!levelForm.plant_id}
                />
              </MasterField>
              <MasterField label="Storage location">
                <MasterFieldSelect
                  showLabelOnly
                  value={levelForm.storage_location_id}
                  onValueChange={(value) =>
                    setLevelForm((current) => ({
                      ...current,
                      storage_location_id: value,
                      station_id: "",
                      rack_id: "",
                    }))
                  }
                  options={storageLocationSelectOptions(
                    storageLocationsForLevel,
                  )}
                  disabled={!levelForm.warehouse_id}
                />
              </MasterField>
              <MasterField label="Station">
                <MasterFieldSelect
                  showLabelOnly
                  value={levelForm.station_id}
                  onValueChange={(value) =>
                    setLevelForm((current) => ({
                      ...current,
                      station_id: value,
                      rack_id: "",
                    }))
                  }
                  options={stationSelectOptions(stationsForLevel)}
                  disabled={!levelForm.storage_location_id}
                />
              </MasterField>
              <MasterField label="Rack">
                <MasterFieldSelect
                  showLabelOnly
                  value={levelForm.rack_id}
                  onValueChange={(value) =>
                    setLevelForm((current) => ({
                      ...current,
                      rack_id: value,
                    }))
                  }
                  options={rackSelectOptions(racksForLevel)}
                  disabled={!levelForm.station_id}
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
          <MasterDialogSection title="Level details">
            <MasterFormGrid>
              <MasterField label="Level code">
                <Input
                  value={levelForm.level_code}
                  onChange={(event) =>
                    setLevelForm((current) => ({
                      ...current,
                      level_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. LEVEL-1"
                />
              </MasterField>
              <MasterField label="Level name">
                <Input
                  value={levelForm.level_name}
                  onChange={(event) =>
                    setLevelForm((current) => ({
                      ...current,
                      level_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Level 1"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={levelForm.description}
                  onChange={(event) =>
                    setLevelForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Optional notes"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "destination-bins" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Hierarchy"
            description="Bins must be linked through a specific level in a rack."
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
                                            station_id: "",
                      rack_id: "",
                      level_id: "",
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
                                            station_id: "",
                      rack_id: "",
                      level_id: "",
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
                                            station_id: "",
                      rack_id: "",
                      level_id: "",
                    }))
                  }
                  options={storageLocationSelectOptions(storageLocationsForBin)}
                  disabled={!binForm.warehouse_id}
                />
              </MasterField>

              <MasterField label="Station">
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.station_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      station_id: value,
                      rack_id: "",
                      level_id: "",
                    }))
                  }
                  options={stationSelectOptions(stationsForBin)}
                  disabled={!binForm.storage_location_id}
                />
              </MasterField>
              <MasterField label="Rack">
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.rack_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({ ...current, rack_id: value,
                      level_id: "" }))
                  }
                  options={rackSelectOptions(racksForBin)}
                  disabled={!binForm.station_id}
                />
              </MasterField>
              <MasterField label="Level">
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.level_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      level_id: value,
                    }))
                  }
                  options={levelSelectOptions(levelsForBin)}
                  disabled={!binForm.rack_id}
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
          <MasterDialogSection title="Bin details">
            <MasterFormGrid>
              <MasterField label="Bin code">
                <Input
                  value={binForm.bin_code}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      bin_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. WMSD-PICK-01"
                />
              </MasterField>
              <MasterField label="Bin name">
                <Input
                  value={binForm.bin_name}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      bin_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Pick face 01"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={binForm.description}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Optional notes"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}
    </MasterCreateDialog>
  );
}
