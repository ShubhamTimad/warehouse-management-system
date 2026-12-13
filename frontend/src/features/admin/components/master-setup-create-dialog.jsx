import { useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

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
    title: "Create Plant",
    description:
      "",
    submitLabel: "Create",
    workingKey: "create-plant",
    size: "sm",
  },
  warehouses: {
    title: "Create Warehouse",
    description: "",
    submitLabel: "Create",
    workingKey: "create-warehouse",
    size: "md",
  },
  "storage-locations": {
    title: "Create Storage Location",
    description: "",
    submitLabel: "Create",
    workingKey: "create-storage-location",
    size: "md",
  },
  racks: {
    title: "Create Rack",
    description: "",
    submitLabel: "Create",
    workingKey: "create-rack",
    size: "md",
  },
  "destination-bins": {
    title: "Create Bin",
    description: "",
    submitLabel: "Create",
    workingKey: "create-bin",
    size: "lg",
  },
  suppliers: {
    title: "Create Supplier",
    description: "",
    submitLabel: "Create",
    workingKey: "create-supplier",
    size: "sm",
  },
};

const EDIT_DIALOG_META = {
  plants: {
    title: "Edit Plant",
    description: "",
    submitLabel: "Save",
    workingKey: "update-plant",
    size: "sm",
  },
  warehouses: {
    title: "Edit Warehouse",
    description: "",
    submitLabel: "Save",
    workingKey: "update-warehouse",
    size: "md",
  },
  "storage-locations": {
    title: "Edit Storage Location",
    description: "",
    submitLabel: "Save",
    workingKey: "update-storage-location",
    size: "md",
  },
  racks: {
    title: "Edit Rack",
    description: "",
    submitLabel: "Save",
    workingKey: "update-rack",
    size: "md",
  },
  "destination-bins": {
    title: "Edit Bin",
    description: "",
    submitLabel: "Save",
    workingKey: "update-bin",
    size: "lg",
  },
  suppliers: {
    title: "Edit Supplier",
    description: "",
    submitLabel: "Save",
    workingKey: "update-supplier",
    size: "sm",
  },
};

function plantSelectOptions(plants) {
  return [
    { value: "", label: "Select a Plant" },
    ...plants.map((plant) => ({
      value: String(plant.id),
      label: `${plant.code} · ${plant.name}`,
    })),
  ];
}

function warehouseSelectOptions(warehouses) {
  return [
    { value: "", label: "Select a Warehouse" },
    ...warehouses.map((warehouse) => ({
      value: warehouse.id,
      label: `${warehouse.warehouse_code} · ${warehouse.warehouse_name}`,
    })),
  ];
}

function storageLocationSelectOptions(locations) {
  return [
    { value: "", label: "Select a Storage Location" },
    ...locations.map((location) => ({
      value: location.id,
      label: `${location.storage_location_code} · ${location.storage_location_name}`,
    })),
  ];
}

function rackSelectOptions(racks) {
  return [
    { value: "", label: "Select a Rack" },
    ...racks.map((rack) => ({
      value: rack.id,
      label: `${rack.rack_code} · ${rack.rack_name}`,
    })),
  ];
}


export function MasterSetupCreateDialog({
  activeDialog,
  working,
  sortedPlants,
  storageLocationWarehouses,
  binWarehouses,
  plantForm,
  warehouseForm,
  storageLocationForm,
  rackForm,
  binForm,
  supplierForm,
  storageLocationsForBin,
  storageLocationsForRack,
  racksForBin,
  setPlantForm,
  setWarehouseForm,
  setStorageLocationForm,
  setRackForm,
  setBinForm,
  setSupplierForm,
  onOpenChange,
  onSubmit,
  onCancel,
  mode = "create",
  error,
  flash,
}) {
  // Auto-select single-option cascading hierarchy dropdowns on create
  useEffect(() => {
    if (!activeDialog || mode !== "create") return;

    if (activeDialog === "warehouses") {
      if (!warehouseForm.plant_id && sortedPlants?.length === 1) {
        setWarehouseForm((current) => ({
          ...current,
          plant_id: String(sortedPlants[0].id),
        }));
      }
      return;
    }

    if (activeDialog === "storage-locations") {
      if (!storageLocationForm.plant_id && sortedPlants?.length === 1) {
        setStorageLocationForm((current) => ({
          ...current,
          plant_id: String(sortedPlants[0].id),
          warehouse_id: "",
        }));
      } else if (
        storageLocationForm.plant_id &&
        !storageLocationForm.warehouse_id &&
        storageLocationWarehouses?.length === 1
      ) {
        setStorageLocationForm((current) => ({
          ...current,
          warehouse_id: storageLocationWarehouses[0].id,
        }));
      }
      return;
    }

    if (activeDialog === "racks") {
      if (!rackForm.plant_id && sortedPlants?.length === 1) {
        setRackForm((current) => ({
          ...current,
          plant_id: String(sortedPlants[0].id),
          warehouse_id: "",
          storage_location_id: "",
        }));
      } else if (
        rackForm.plant_id &&
        !rackForm.warehouse_id &&
        storageLocationWarehouses?.length === 1
      ) {
        setRackForm((current) => ({
          ...current,
          warehouse_id: storageLocationWarehouses[0].id,
          storage_location_id: "",
        }));
      } else if (
        rackForm.warehouse_id &&
        !rackForm.storage_location_id &&
        storageLocationsForRack?.length === 1
      ) {
        setRackForm((current) => ({
          ...current,
          storage_location_id: storageLocationsForRack[0].id,
        }));
      }
      return;
    }

    if (activeDialog === "destination-bins") {
      if (!binForm.plant_id && sortedPlants?.length === 1) {
        setBinForm((current) => ({
          ...current,
          plant_id: String(sortedPlants[0].id),
          warehouse_id: "",
          storage_location_id: "",
          rack_id: "",
        }));
      } else if (
        binForm.plant_id &&
        !binForm.warehouse_id &&
        binWarehouses?.length === 1
      ) {
        setBinForm((current) => ({
          ...current,
          warehouse_id: binWarehouses[0].id,
          storage_location_id: "",
          rack_id: "",
        }));
      } else if (
        binForm.warehouse_id &&
        !binForm.storage_location_id &&
        storageLocationsForBin?.length === 1
      ) {
        setBinForm((current) => ({
          ...current,
          storage_location_id: storageLocationsForBin[0].id,
          rack_id: "",
        }));
      } else if (
        binForm.storage_location_id &&
        !binForm.rack_id &&
        racksForBin?.length === 1
      ) {
        setBinForm((current) => ({
          ...current,
          rack_id: racksForBin[0].id,
        }));
      }
    }
  }, [
    activeDialog,
    mode,
    sortedPlants,
    storageLocationWarehouses,
    binWarehouses,
    storageLocationsForRack,
    storageLocationsForBin,
    racksForBin,
    warehouseForm.plant_id,
    storageLocationForm.plant_id,
    storageLocationForm.warehouse_id,
    rackForm.plant_id,
    rackForm.warehouse_id,
    rackForm.storage_location_id,
    binForm.plant_id,
    binForm.warehouse_id,
    binForm.storage_location_id,
    binForm.rack_id,
    setWarehouseForm,
    setStorageLocationForm,
    setRackForm,
    setBinForm,
  ]);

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
      submitting={working === meta.workingKey || working === "update-plant" || working === "update-warehouse" || working === "update-storage-location" || working === "update-rack" || working === "update-bin"}
      size={meta.size}
      error={error}
      onSubmit={() => onSubmit(activeDialog)}
      onCancel={() => onCancel(activeDialog)}
    >
      {activeDialog === "plants" ? (
        <div className="space-y-4">
          <MasterField label="Plant Code" required>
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
          <MasterField label="Plant Name" required>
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
            title=""
            description=""
          >
            <MasterField label="Plant" required>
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
          <MasterDialogSection title="Warehouse Detail">
            <MasterFormGrid>
              <MasterField label="Warehouse Code" required>
                <Input
                  value={warehouseForm.warehouse_code}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. WMS-01"
                />
              </MasterField>
              <MasterField label="Warehouse Name" required>
                <Input
                  value={warehouseForm.warehouse_name}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Central Distribution Hub"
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
                  placeholder="Optional Note"
                />
              </MasterField>
              <div className="md:col-span-2 flex items-center justify-between rounded-lg border border-border/80 bg-muted/30 p-3">
                <div className="space-y-0.5">
                  <span className="text-sm font-medium text-foreground">Quality Inspection (QI)</span>
                  <p className="text-xs text-muted-foreground">
                    When enabled, inbound Goods Receipts for this warehouse must undergo Quality Inspection before label print & putaway.
                  </p>
                </div>
                <Switch
                  checked={Boolean(warehouseForm.is_quality_inspection_enabled)}
                  onCheckedChange={(checked) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      is_quality_inspection_enabled: checked,
                    }))
                  }
                />
              </div>
              <div className="md:col-span-2 flex items-center justify-between rounded-lg border border-border/80 bg-muted/30 p-3">
                <div className="space-y-0.5">
                  <span className="text-sm font-medium text-foreground">Material RFID</span>
                  <p className="text-xs text-muted-foreground">
                    When off, material scans use QR / Barcode.
                  </p>
                </div>
                <Switch
                  checked={String(warehouseForm.material_scan_mode || "").toUpperCase() === "RFID"}
                  onCheckedChange={(checked) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      material_scan_mode: checked ? "RFID" : "SCANNER_CODE",
                    }))
                  }
                />
              </div>
              <div className="md:col-span-2 flex items-center justify-between rounded-lg border border-border/80 bg-muted/30 p-3">
                <div className="space-y-0.5">
                  <span className="text-sm font-medium text-foreground">Bin RFID</span>
                  <p className="text-xs text-muted-foreground">
                    When off, bin scans use QR / Barcode.
                  </p>
                </div>
                <Switch
                  checked={String(warehouseForm.bin_scan_mode || "").toUpperCase() === "RFID"}
                  onCheckedChange={(checked) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      bin_scan_mode: checked ? "RFID" : "SCANNER_CODE",
                    }))
                  }
                />
              </div>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "storage-locations" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title=""
            description=""
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <MasterField label="Plant" required>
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
              <MasterField label="Warehouse" required>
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
          <MasterDialogSection title="Storage Location Detail">
            <MasterFormGrid>
              <MasterField label="Storage Location Code" required>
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
              <MasterField label="Storage Location Name" required>
                <Input
                  value={storageLocationForm.storage_location_name}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      storage_location_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Bulk Storage"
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
                  placeholder="Optional Note"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "racks" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title=""
            description=""
          >
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
              <MasterField label="Plant" required>
                <MasterFieldSelect
                  showLabelOnly
                  value={rackForm.plant_id}
                  onValueChange={(value) =>
                    setRackForm((current) => ({
                      ...current,
                      plant_id: value,
                      warehouse_id: "",
                      storage_location_id: "",
                    }))
                  }
                  options={plantSelectOptions(sortedPlants)}
                />
              </MasterField>
              <MasterField label="Warehouse" required>
                <MasterFieldSelect
                  showLabelOnly
                  value={rackForm.warehouse_id}
                  onValueChange={(value) =>
                    setRackForm((current) => ({
                      ...current,
                      warehouse_id: value,
                      storage_location_id: "",
                    }))
                  }
                  options={warehouseSelectOptions(storageLocationWarehouses)}
                  disabled={!rackForm.plant_id}
                />
              </MasterField>
              <MasterField label="Storage Location" required>
                <MasterFieldSelect
                  showLabelOnly
                  value={rackForm.storage_location_id}
                  onValueChange={(value) =>
                    setRackForm((current) => ({
                      ...current,
                      storage_location_id: value,
                    }))
                  }
                  options={storageLocationSelectOptions(storageLocationsForRack)}
                  disabled={!rackForm.warehouse_id}
                />
              </MasterField>
            </div>
          </MasterDialogSection>
          <MasterDialogSection title="Rack Detail">
            <MasterFormGrid>
              <MasterField label="Rack Code" required>
                <Input
                  value={rackForm.rack_code}
                  onChange={(event) =>
                    setRackForm((current) => ({
                      ...current,
                      rack_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. RACK-A01"
                />
              </MasterField>
              <MasterField label="Rack Name" required>
                <Input
                  value={rackForm.rack_name}
                  onChange={(event) =>
                    setRackForm((current) => ({
                      ...current,
                      rack_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Heavy Duty Pallet Rack A"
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
                  placeholder="Optional Note"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}

      {activeDialog === "destination-bins" ? (
        <MasterDialogForm>
          <MasterDialogSection
            title=""
            description=""
          >
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
              <MasterField label="Plant" required>
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.plant_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      plant_id: value,
                      warehouse_id: "",
                      storage_location_id: "",
                      rack_id: "",
                    }))
                  }
                  options={plantSelectOptions(sortedPlants)}
                />
              </MasterField>
              <MasterField label="Warehouse" required>
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.warehouse_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      warehouse_id: value,
                      storage_location_id: "",
                      rack_id: "",
                    }))
                  }
                  options={warehouseSelectOptions(binWarehouses)}
                  disabled={!binForm.plant_id}
                />
              </MasterField>
              <MasterField label="Storage Location" required>
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.storage_location_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      storage_location_id: value,
                      rack_id: "",
                    }))
                  }
                  options={storageLocationSelectOptions(storageLocationsForBin)}
                  disabled={!binForm.warehouse_id}
                />
              </MasterField>
              <MasterField label="Rack" required>
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.rack_id || ""}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      rack_id: value,
                    }))
                  }
                  options={rackSelectOptions(racksForBin || [])}
                  disabled={!binForm.storage_location_id}
                />
              </MasterField>
            </div>
          </MasterDialogSection>
          <MasterDialogSection title="Bin Detail">
            <MasterFormGrid>
              <MasterField label="Bin Code" required>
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
              <MasterField label="Bin Name" required>
                <Input
                  value={binForm.bin_name}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      bin_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Pick Face 01"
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
                  placeholder="Optional Note"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : activeDialog === "suppliers" && supplierForm ? (
        <MasterDialogForm>
          <MasterDialogSection title="Supplier Detail">
            <MasterFormGrid>
              <MasterField label="Supplier Code" required>
                <Input
                  value={supplierForm.supplier_code || ""}
                  onChange={(event) =>
                    setSupplierForm((current) => ({
                      ...current,
                      supplier_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. SUP-101"
                />
              </MasterField>
              <MasterField label="Supplier Name" required>
                <Input
                  value={supplierForm.supplier_name || ""}
                  onChange={(event) =>
                    setSupplierForm((current) => ({
                      ...current,
                      supplier_name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Chemical Solutions Ltd."
                />
              </MasterField>
              <MasterField label="Display Name " className="md:col-span-2">
                <Input
                  value={supplierForm.supplier_display || ""}
                  onChange={(event) =>
                    setSupplierForm((current) => ({
                      ...current,
                      supplier_display: event.target.value,
                    }))
                  }
                  placeholder="e.g. SUP-101 - Chemical Solutions Ltd."
                />
              </MasterField>
            </MasterFormGrid>
          </MasterDialogSection>
        </MasterDialogForm>
      ) : null}
    </MasterCreateDialog>
  );
}
