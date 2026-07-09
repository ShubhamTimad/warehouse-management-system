import type { Dispatch, SetStateAction } from "react";
import { Input } from "@/components/ui/input";
import type {
  OrgUnitPublic,
  StorageLocationResponse,
  StorageTypeResponse,
  WarehouseResponse,
} from "../../../types/api";
import {
  MasterCreateDialog,
  MasterDialogForm,
  MasterDialogSection,
  type MasterDialogSize,
} from "../components/master-entity-ui";
import {
  MasterField,
  MasterFieldSelect,
  MasterFormGrid,
  type MasterSelectOption,
} from "../components/master-setup-ui";
import type {
  BinFormState,
  PlantFormState,
  StorageLocationFormState,
  StorageTypeFormState,
  WarehouseFormState,
} from "../types";

export type MasterCreateDialogKey =
  | "plants"
  | "warehouses"
  | "storage-locations"
  | "storage-types"
  | "destination-bins";

const CREATE_DIALOG_META: Record<
  MasterCreateDialogKey,
  {
    title: string;
    description: string;
    submitLabel: string;
    workingKey: string;
    size: MasterDialogSize;
  }
> = {
  plants: {
    title: "Create plant",
    description: "Define a manufacturing or distribution plant for the warehouse hierarchy.",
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
  "storage-types": {
    title: "Create storage type",
    description: "Group destination bins within a storage location.",
    submitLabel: "Create storage type",
    workingKey: "create-storage-type",
    size: "lg",
  },
  "destination-bins": {
    title: "Create destination bin",
    description: "Add an executable bin used for putaway and stock placement.",
    submitLabel: "Create destination bin",
    workingKey: "create-bin",
    size: "xl",
  },
};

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

interface MasterSetupCreateDialogProps {
  activeDialog: MasterCreateDialogKey | null;
  working: string | null;
  sortedPlants: OrgUnitPublic[];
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
  setPlantForm: Dispatch<SetStateAction<PlantFormState>>;
  setWarehouseForm: Dispatch<SetStateAction<WarehouseFormState>>;
  setStorageLocationForm: Dispatch<SetStateAction<StorageLocationFormState>>;
  setStorageTypeForm: Dispatch<SetStateAction<StorageTypeFormState>>;
  setBinForm: Dispatch<SetStateAction<BinFormState>>;
  onOpenChange: (open: boolean) => void;
  onSubmit: (entity: MasterCreateDialogKey) => void;
  onCancel: (entity: MasterCreateDialogKey) => void;
}

export function MasterSetupCreateDialog({
  activeDialog,
  working,
  sortedPlants,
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
  setPlantForm,
  setWarehouseForm,
  setStorageLocationForm,
  setStorageTypeForm,
  setBinForm,
  onOpenChange,
  onSubmit,
  onCancel,
}: MasterSetupCreateDialogProps) {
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
              onChange={(event) => setPlantForm((current) => ({ ...current, code: event.target.value }))}
              placeholder="e.g. TAKEDA"
              autoFocus
            />
          </MasterField>
          <MasterField label="Plant name">
            <Input
              value={plantForm.name}
              onChange={(event) => setPlantForm((current) => ({ ...current, name: event.target.value }))}
              placeholder="e.g. Takeda Manufacturing"
            />
          </MasterField>
        </div>
      ) : null}

      {activeDialog === "warehouses" ? (
        <MasterDialogForm>
          <MasterDialogSection title="Plant assignment" description="Every warehouse belongs to one plant.">
            <MasterField label="Plant">
              <MasterFieldSelect
                showLabelOnly
                value={warehouseForm.plant_id}
                onValueChange={(value) => setWarehouseForm((current) => ({ ...current, plant_id: value }))}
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
                    setWarehouseForm((current) => ({ ...current, warehouse_code: event.target.value }))
                  }
                  placeholder="e.g. WMSD-WH1"
                />
              </MasterField>
              <MasterField label="Warehouse name">
                <Input
                  value={warehouseForm.warehouse_name}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({ ...current, warehouse_name: event.target.value }))
                  }
                  placeholder="e.g. Main warehouse"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={warehouseForm.description}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({ ...current, description: event.target.value }))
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
                    setStorageLocationForm((current) => ({ ...current, warehouse_id: value }))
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
                    setStorageLocationForm((current) => ({ ...current, description: event.target.value }))
                  }
                  placeholder="Optional notes"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "storage-types" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title="Hierarchy"
            description="Storage types are created inside a plant, warehouse, and storage location."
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
            </MasterFormGrid>
          </MasterDialogSection>
          <MasterDialogSection title="Storage type details">
            <MasterFormGrid>
              <MasterField label="Storage type code">
                <Input
                  value={storageTypeForm.storage_type_code}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({ ...current, storage_type_code: event.target.value }))
                  }
                  placeholder="e.g. RACK-A"
                />
              </MasterField>
              <MasterField label="Storage type name">
                <Input
                  value={storageTypeForm.storage_type_name}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({ ...current, storage_type_name: event.target.value }))
                  }
                  placeholder="e.g. Rack zone A"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={storageTypeForm.description}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({ ...current, description: event.target.value }))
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
            description="Destination bins must be linked through plant, warehouse, storage location, and storage type."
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
            </MasterFormGrid>
          </MasterDialogSection>
          <MasterDialogSection title="Bin details">
            <MasterFormGrid>
              <MasterField label="Destination bin code">
                <Input
                  value={binForm.bin_code}
                  onChange={(event) => setBinForm((current) => ({ ...current, bin_code: event.target.value }))}
                  placeholder="e.g. WMSD-PICK-01"
                />
              </MasterField>
              <MasterField label="Destination bin name">
                <Input
                  value={binForm.bin_name}
                  onChange={(event) => setBinForm((current) => ({ ...current, bin_name: event.target.value }))}
                  placeholder="e.g. Pick face 01"
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <Input
                  value={binForm.description}
                  onChange={(event) => setBinForm((current) => ({ ...current, description: event.target.value }))}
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
