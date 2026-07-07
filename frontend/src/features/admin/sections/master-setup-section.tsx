import type { Dispatch, SetStateAction } from "react";
import { Boxes, Factory, MapPin, Package, ShoppingCart, Warehouse } from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import {
  WorkspaceTabs,
  WorkspaceTabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
import {
  MasterField,
  MasterFormActions,
  MasterFormGrid,
  MasterStepCard,
  masterInputClass,
  masterSelectClass,
} from "../components/master-setup-ui";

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
  onCreatePlant: () => void;
  onCreateWarehouse: () => void;
  onCreateStorageLocation: () => void;
  onCreateStorageType: () => void;
  onCreateBin: () => void;
  onCreatePurchaseOrder: () => void;
  onResetPurchaseOrderForm: () => void;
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
  return (
    <>
      <KpiGrid>
        <KpiCard label="Plants" value={plants.length.toLocaleString()} icon={Factory} accent />
        <KpiCard label="Warehouses" value={warehouses.length.toLocaleString()} icon={Warehouse} />
        <KpiCard label="Storage locations" value={storageLocations.length.toLocaleString()} icon={MapPin} />
        <KpiCard label="Storage types" value={storageTypes.length.toLocaleString()} icon={Package} />
        <KpiCard label="Destination bins" value={bins.length.toLocaleString()} icon={Boxes} />
        <KpiCard label="Purchase orders" value={purchaseOrders.length.toLocaleString()} icon={ShoppingCart} />
      </KpiGrid>

      <WorkspaceTabs defaultValue="create" className="min-h-0 flex-1">
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="create">Create hierarchy</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="purchase-orders">Purchase orders</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="registry">Master registry</WorkspaceTabsTrigger>
        </WorkspaceTabsList>

        <WorkspaceTabsContent value="create" className="pt-4">
          <AdminPanel
            title="Warehouse hierarchy creation"
            description="Create the hierarchy in this order: plant, warehouse, storage location, storage type, then destination bin."
            contentClassName="p-5"
          >
            <div className="grid gap-4 xl:grid-cols-2">
          <MasterStepCard step="1" title="Plant">
            <MasterFormGrid>
              <MasterField label="Plant code">
                <input
                  className={masterInputClass}
                  value={plantForm.code}
                  onChange={(event) =>
                    setPlantForm((current) => ({ ...current, code: event.target.value }))
                  }
                />
              </MasterField>
              <MasterField label="Plant name">
                <input
                  className={masterInputClass}
                  value={plantForm.name}
                  onChange={(event) =>
                    setPlantForm((current) => ({ ...current, name: event.target.value }))
                  }
                />
              </MasterField>
            </MasterFormGrid>
            <MasterFormActions>
              <Button type="button" onClick={onCreatePlant} disabled={working === "create-plant"}>
                {working === "create-plant" ? "Creating..." : "Create plant"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setPlantForm(emptyPlantForm)}>
                Clear
              </Button>
            </MasterFormActions>
          </MasterStepCard>

          <MasterStepCard step="2" title="Warehouse">
            <MasterFormGrid>
              <MasterField label="Plant">
                <select
                  className={masterSelectClass}
                  value={warehouseForm.plant_id}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({ ...current, plant_id: event.target.value }))
                  }
                >
                  <option value="">Select a plant</option>
                  {sortedPlants.map((plant) => (
                    <option key={plant.id} value={plant.id}>
                      {plant.code} · {plant.name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Warehouse code">
                <input
                  className={masterInputClass}
                  value={warehouseForm.warehouse_code}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_code: event.target.value,
                    }))
                  }
                />
              </MasterField>
              <MasterField label="Warehouse name">
                <input
                  className={masterInputClass}
                  value={warehouseForm.warehouse_name}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_name: event.target.value,
                    }))
                  }
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <input
                  className={masterInputClass}
                  value={warehouseForm.description}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </MasterField>
            </MasterFormGrid>
            <MasterFormActions>
              <Button type="button" onClick={onCreateWarehouse} disabled={working === "create-warehouse"}>
                {working === "create-warehouse" ? "Creating..." : "Create warehouse"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setWarehouseForm(emptyWarehouseForm)}>
                Clear
              </Button>
            </MasterFormActions>
          </MasterStepCard>

          <MasterStepCard step="3" title="Storage location">
            <MasterFormGrid>
              <MasterField label="Plant">
                <select
                  className={masterSelectClass}
                  value={storageLocationForm.plant_id}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      plant_id: event.target.value,
                      warehouse_id: "",
                    }))
                  }
                >
                  <option value="">Select a plant</option>
                  {sortedPlants.map((plant) => (
                    <option key={plant.id} value={plant.id}>
                      {plant.code} · {plant.name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Warehouse">
                <select
                  className={masterSelectClass}
                  value={storageLocationForm.warehouse_id}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      warehouse_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Select a warehouse</option>
                  {storageLocationWarehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.warehouse_code} · {warehouse.warehouse_name}
                    </option>
                  ))}
                </select>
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
                    setStorageLocationForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </MasterField>
            </MasterFormGrid>
            <MasterFormActions>
              <Button type="button" onClick={onCreateStorageLocation} disabled={working === "create-storage-location"}>
                {working === "create-storage-location" ? "Creating..." : "Create storage location"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setStorageLocationForm(emptyStorageLocationForm)}>
                Clear
              </Button>
            </MasterFormActions>
          </MasterStepCard>

          <MasterStepCard step="4" title="Storage type">
            <MasterFormGrid>
              <MasterField label="Plant">
                <select
                  className={masterSelectClass}
                  value={storageTypeForm.plant_id}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      plant_id: event.target.value,
                      warehouse_id: "",
                      storage_location_id: "",
                    }))
                  }
                >
                  <option value="">Select a plant</option>
                  {sortedPlants.map((plant) => (
                    <option key={plant.id} value={plant.id}>
                      {plant.code} · {plant.name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Warehouse">
                <select
                  className={masterSelectClass}
                  value={storageTypeForm.warehouse_id}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      warehouse_id: event.target.value,
                      storage_location_id: "",
                    }))
                  }
                >
                  <option value="">Select a warehouse</option>
                  {storageTypeWarehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.warehouse_code} · {warehouse.warehouse_name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Storage location">
                <select
                  className={masterSelectClass}
                  value={storageTypeForm.storage_location_id}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      storage_location_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Select a storage location</option>
                  {storageLocationsForType.map((storageLocation) => (
                    <option key={storageLocation.id} value={storageLocation.id}>
                      {storageLocation.storage_location_code} · {storageLocation.storage_location_name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Storage type code">
                <input
                  className={masterInputClass}
                  value={storageTypeForm.storage_type_code}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      storage_type_code: event.target.value,
                    }))
                  }
                />
              </MasterField>
              <MasterField label="Storage type name">
                <input
                  className={masterInputClass}
                  value={storageTypeForm.storage_type_name}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      storage_type_name: event.target.value,
                    }))
                  }
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <input
                  className={masterInputClass}
                  value={storageTypeForm.description}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </MasterField>
            </MasterFormGrid>
            <MasterFormActions>
              <Button type="button" onClick={onCreateStorageType} disabled={working === "create-storage-type"}>
                {working === "create-storage-type" ? "Creating..." : "Create storage type"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setStorageTypeForm(emptyStorageTypeForm)}>
                Clear
              </Button>
            </MasterFormActions>
          </MasterStepCard>

          <MasterStepCard step="5" title="Destination bin">
            <MasterFormGrid>
              <MasterField label="Plant">
                <select
                  className={masterSelectClass}
                  value={binForm.plant_id}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      plant_id: event.target.value,
                      warehouse_id: "",
                      storage_location_id: "",
                      storage_type_id: "",
                    }))
                  }
                >
                  <option value="">Select a plant</option>
                  {sortedPlants.map((plant) => (
                    <option key={plant.id} value={plant.id}>
                      {plant.code} · {plant.name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Warehouse">
                <select
                  className={masterSelectClass}
                  value={binForm.warehouse_id}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      warehouse_id: event.target.value,
                      storage_location_id: "",
                      storage_type_id: "",
                    }))
                  }
                >
                  <option value="">Select a warehouse</option>
                  {binWarehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.warehouse_code} · {warehouse.warehouse_name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Storage location">
                <select
                  className={masterSelectClass}
                  value={binForm.storage_location_id}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      storage_location_id: event.target.value,
                      storage_type_id: "",
                    }))
                  }
                >
                  <option value="">Select a storage location</option>
                  {storageLocationsForBin.map((storageLocation) => (
                    <option key={storageLocation.id} value={storageLocation.id}>
                      {storageLocation.storage_location_code} · {storageLocation.storage_location_name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Storage type">
                <select
                  className={masterSelectClass}
                  value={binForm.storage_type_id}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      storage_type_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Select a storage type</option>
                  {storageTypesForBin.map((storageType) => (
                    <option key={storageType.id} value={storageType.id}>
                      {storageType.storage_type_code} · {storageType.storage_type_name}
                    </option>
                  ))}
                </select>
              </MasterField>
              <MasterField label="Destination bin code">
                <input
                  className={masterInputClass}
                  value={binForm.bin_code}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      bin_code: event.target.value,
                    }))
                  }
                />
              </MasterField>
              <MasterField label="Destination bin name">
                <input
                  className={masterInputClass}
                  value={binForm.bin_name}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      bin_name: event.target.value,
                    }))
                  }
                />
              </MasterField>
              <MasterField label="Description" className="md:col-span-2">
                <input
                  className={masterInputClass}
                  value={binForm.description}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </MasterField>
            </MasterFormGrid>
            <MasterFormActions>
              <Button type="button" onClick={onCreateBin} disabled={working === "create-bin"}>
                {working === "create-bin" ? "Creating..." : "Create destination bin"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setBinForm(emptyBinForm)}>
                Clear
              </Button>
            </MasterFormActions>
          </MasterStepCard>
            </div>
          </AdminPanel>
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

        <WorkspaceTabsContent value="registry" className="pt-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <AdminPanel title="Plants" headerActions={<span className="text-xs font-medium text-muted-foreground">{sortedPlants.length} records</span>}>
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Code</AdminTableHeadCell>
                    <AdminTableHeadCell>Name</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {sortedPlants.length ? (
                    sortedPlants.map((plant) => (
                      <tr key={plant.id}>
                        <AdminTableCell>{plant.code}</AdminTableCell>
                        <AdminTableCell>{plant.name}</AdminTableCell>
                      </tr>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={2}>No plants created yet.</AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </AdminPanel>

            <AdminPanel title="Warehouses" headerActions={<span className="text-xs font-medium text-muted-foreground">{sortedWarehouses.length} records</span>}>
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Code</AdminTableHeadCell>
                    <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {sortedWarehouses.length ? (
                    sortedWarehouses.map((warehouse) => (
                      <tr key={warehouse.id}>
                        <AdminTableCell>{warehouse.warehouse_code}</AdminTableCell>
                        <AdminTableCell>{plantsById.get(warehouse.plant_id)?.code ?? "-"}</AdminTableCell>
                      </tr>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={2}>No warehouses created yet.</AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </AdminPanel>

            <AdminPanel title="Storage locations" headerActions={<span className="text-xs font-medium text-muted-foreground">{sortedStorageLocations.length} records</span>}>
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Code</AdminTableHeadCell>
                    <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {sortedStorageLocations.length ? (
                    sortedStorageLocations.map((storageLocation) => (
                      <tr key={storageLocation.id}>
                        <AdminTableCell>{storageLocation.storage_location_code}</AdminTableCell>
                        <AdminTableCell>{warehousesById.get(storageLocation.warehouse_id)?.warehouse_code ?? "-"}</AdminTableCell>
                      </tr>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={2}>No storage locations created yet.</AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </AdminPanel>

            <AdminPanel title="Storage types" headerActions={<span className="text-xs font-medium text-muted-foreground">{sortedStorageTypes.length} records</span>}>
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Code</AdminTableHeadCell>
                    <AdminTableHeadCell>Location</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {sortedStorageTypes.length ? (
                    sortedStorageTypes.map((storageType) => (
                      <tr key={storageType.id}>
                        <AdminTableCell>{storageType.storage_type_code}</AdminTableCell>
                        <AdminTableCell>{storageLocationsById.get(storageType.storage_location_id)?.storage_location_code ?? "-"}</AdminTableCell>
                      </tr>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={2}>No storage types created yet.</AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </AdminPanel>

            <AdminPanel
              className="xl:col-span-2"
              title="Destination bins"
              headerActions={<span className="text-xs font-medium text-muted-foreground">{sortedBins.length} records</span>}
            >
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Bin</AdminTableHeadCell>
                    <AdminTableHeadCell>Storage type</AdminTableHeadCell>
                    <AdminTableHeadCell>Storage location</AdminTableHeadCell>
                    <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                    <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {sortedBins.length ? (
                    sortedBins.map((bin) => {
                      const storageType = storageTypesById.get(bin.storage_type_id);
                      const storageLocation = storageType
                        ? storageLocationsById.get(storageType.storage_location_id)
                        : undefined;
                      const warehouse = storageLocation
                        ? warehousesById.get(storageLocation.warehouse_id)
                        : undefined;
                      const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;

                      return (
                        <tr key={bin.id}>
                          <AdminTableCell>{bin.bin_code}</AdminTableCell>
                          <AdminTableCell>{storageType?.storage_type_code ?? "-"}</AdminTableCell>
                          <AdminTableCell>{storageLocation?.storage_location_code ?? "-"}</AdminTableCell>
                          <AdminTableCell>{warehouse?.warehouse_code ?? "-"}</AdminTableCell>
                          <AdminTableCell>{plant?.code ?? "-"}</AdminTableCell>
                        </tr>
                      );
                    })
                  ) : (
                    <AdminTableEmptyRow colSpan={5}>No destination bins created yet.</AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </AdminPanel>
          </div>
        </WorkspaceTabsContent>
      </WorkspaceTabs>
    </>
  );
}
