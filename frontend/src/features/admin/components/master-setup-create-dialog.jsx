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
  "destination-bins": {
    title: "Create bin",
    description:
      "Add a bin directly under a storage location. The internal hierarchy is created automatically.",
    submitLabel: "Create bin",
    workingKey: "create-bin",
    size: "lg",
  },
};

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

const EDIT_DIALOG_META = {
  plants: {
    title: "Edit plant",
    description: "Update the details for this manufacturing or distribution plant.",
    submitLabel: "Save changes",
    workingKey: "update-plant",
    size: "sm",
  },
  warehouses: {
    title: "Edit warehouse",
    description: "Update the warehouse details.",
    submitLabel: "Save changes",
    workingKey: "update-warehouse",
    size: "md",
  },
  "storage-locations": {
    title: "Edit storage location",
    description: "Update the storage location details.",
    submitLabel: "Save changes",
    workingKey: "update-storage-location",
    size: "md",
  },
  "destination-bins": {
    title: "Edit bin",
    description: "Update the bin details.",
    submitLabel: "Save changes",
    workingKey: "update-bin",
    size: "lg",
  },
};

export function MasterSetupCreateDialog({
  activeDialog,
  working,
  sortedPlants,
  storageLocationWarehouses,
  binWarehouses,
  plantForm,
  warehouseForm,
  storageLocationForm,
  binForm,
  storageLocationsForBin,
  setPlantForm,
  setWarehouseForm,
  setStorageLocationForm,
  setBinForm,
  onOpenChange,
  onSubmit,
  onCancel,
  mode = "create",
  error,
  flash,
}) {
  if (!activeDialog) {
    return null;
  }

  const meta = mode === "edit" ? EDIT_DIALOG_META[activeDialog] : CREATE_DIALOG_META[activeDialog];

  return (
    <MasterCreateDialog
      open
      onOpenChange={onOpenChange}
      title={meta.title}
      description={meta.description}
      submitLabel={meta.submitLabel}
      submitting={working === meta.workingKey || working === "update-plant" || working === "update-warehouse" || working === "update-storage-location" || working === "update-bin"}
      size={meta.size}
      error={error || (flash?.type === "error" ? flash : null)}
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
            <div className="grid gap-4">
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
            </div>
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

      {activeDialog === "destination-bins" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Hierarchy"
            description="Bins are assigned directly to a storage location."
          >
            <div className="grid gap-4">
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
                    }))
                  }
                  options={storageLocationSelectOptions(storageLocationsForBin)}
                  disabled={!binForm.warehouse_id}
                />
              </MasterField>
            </div>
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
