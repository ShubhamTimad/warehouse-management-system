import type { Dispatch, SetStateAction } from "react";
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
    <section className="content-grid">
      <article className="panel-card metric-grid master-metric-grid">
        <div className="metric-card">
          <span>Plants</span>
          <strong>{plants.length}</strong>
        </div>
        <div className="metric-card">
          <span>Warehouses</span>
          <strong>{warehouses.length}</strong>
        </div>
        <div className="metric-card">
          <span>Storage locations</span>
          <strong>{storageLocations.length}</strong>
        </div>
        <div className="metric-card">
          <span>Storage types</span>
          <strong>{storageTypes.length}</strong>
        </div>
        <div className="metric-card">
          <span>Destination bins</span>
          <strong>{bins.length}</strong>
        </div>
        <div className="metric-card">
          <span>Purchase orders</span>
          <strong>{purchaseOrders.length}</strong>
        </div>
      </article>

      <article className="panel-card">
        <div className="panel-head">
          <h2>Warehouse hierarchy creation</h2>
        </div>
        <p className="master-copy">
          Create the hierarchy in this order: plant, warehouse, storage location, storage type, then
          destination bin.
        </p>

        <div className="master-setup-grid">
          <section className="master-card">
            <h3>1. Plant</h3>
            <div className="form-grid">
              <label>
                <span>Plant code</span>
                <input
                  value={plantForm.code}
                  onChange={(event) =>
                    setPlantForm((current) => ({ ...current, code: event.target.value }))
                  }
                />
              </label>
              <label>
                <span>Plant name</span>
                <input
                  value={plantForm.name}
                  onChange={(event) =>
                    setPlantForm((current) => ({ ...current, name: event.target.value }))
                  }
                />
              </label>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="primary-button"
                onClick={onCreatePlant}
                disabled={working === "create-plant"}
              >
                {working === "create-plant" ? "Creating..." : "Create plant"}
              </button>
              <button type="button" className="secondary-button" onClick={() => setPlantForm(emptyPlantForm)}>
                Clear
              </button>
            </div>
          </section>

          <section className="master-card">
            <h3>2. Warehouse</h3>
            <div className="form-grid">
              <label>
                <span>Plant</span>
                <select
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
              </label>
              <label>
                <span>Warehouse code</span>
                <input
                  value={warehouseForm.warehouse_code}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_code: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>Warehouse name</span>
                <input
                  value={warehouseForm.warehouse_name}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      warehouse_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="full-span">
                <span>Description</span>
                <input
                  value={warehouseForm.description}
                  onChange={(event) =>
                    setWarehouseForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="primary-button"
                onClick={onCreateWarehouse}
                disabled={working === "create-warehouse"}
              >
                {working === "create-warehouse" ? "Creating..." : "Create warehouse"}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setWarehouseForm(emptyWarehouseForm)}
              >
                Clear
              </button>
            </div>
          </section>

          <section className="master-card">
            <h3>3. Storage location</h3>
            <div className="form-grid">
              <label>
                <span>Plant</span>
                <select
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
              </label>
              <label>
                <span>Warehouse</span>
                <select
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
              </label>
              <label>
                <span>Storage location code</span>
                <input
                  value={storageLocationForm.storage_location_code}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      storage_location_code: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>Storage location name</span>
                <input
                  value={storageLocationForm.storage_location_name}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      storage_location_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="full-span">
                <span>Description</span>
                <input
                  value={storageLocationForm.description}
                  onChange={(event) =>
                    setStorageLocationForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="primary-button"
                onClick={onCreateStorageLocation}
                disabled={working === "create-storage-location"}
              >
                {working === "create-storage-location" ? "Creating..." : "Create storage location"}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setStorageLocationForm(emptyStorageLocationForm)}
              >
                Clear
              </button>
            </div>
          </section>

          <section className="master-card">
            <h3>4. Storage type</h3>
            <div className="form-grid">
              <label>
                <span>Plant</span>
                <select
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
              </label>
              <label>
                <span>Warehouse</span>
                <select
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
              </label>
              <label>
                <span>Storage location</span>
                <select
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
              </label>
              <label>
                <span>Storage type code</span>
                <input
                  value={storageTypeForm.storage_type_code}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      storage_type_code: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>Storage type name</span>
                <input
                  value={storageTypeForm.storage_type_name}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      storage_type_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="full-span">
                <span>Description</span>
                <input
                  value={storageTypeForm.description}
                  onChange={(event) =>
                    setStorageTypeForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="primary-button"
                onClick={onCreateStorageType}
                disabled={working === "create-storage-type"}
              >
                {working === "create-storage-type" ? "Creating..." : "Create storage type"}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setStorageTypeForm(emptyStorageTypeForm)}
              >
                Clear
              </button>
            </div>
          </section>

          <section className="master-card">
            <h3>5. Destination bin</h3>
            <div className="form-grid">
              <label>
                <span>Plant</span>
                <select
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
              </label>
              <label>
                <span>Warehouse</span>
                <select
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
              </label>
              <label>
                <span>Storage location</span>
                <select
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
              </label>
              <label>
                <span>Storage type</span>
                <select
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
              </label>
              <label>
                <span>Destination bin code</span>
                <input
                  value={binForm.bin_code}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      bin_code: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>Destination bin name</span>
                <input
                  value={binForm.bin_name}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      bin_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="full-span">
                <span>Description</span>
                <input
                  value={binForm.description}
                  onChange={(event) =>
                    setBinForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="primary-button"
                onClick={onCreateBin}
                disabled={working === "create-bin"}
              >
                {working === "create-bin" ? "Creating..." : "Create destination bin"}
              </button>
              <button type="button" className="secondary-button" onClick={() => setBinForm(emptyBinForm)}>
                Clear
              </button>
            </div>
          </section>
        </div>
      </article>

      <PurchaseOrderMasterSection
        working={working}
        purchaseOrders={purchaseOrders}
        purchaseOrderFormOptions={purchaseOrderFormOptions}
        purchaseOrderForm={purchaseOrderForm}
        setPurchaseOrderForm={setPurchaseOrderForm}
        onCreatePurchaseOrder={onCreatePurchaseOrder}
        onResetPurchaseOrderForm={onResetPurchaseOrderForm}
      />

      <article className="panel-card">
        <div className="panel-head">
          <h2>Current hierarchy</h2>
        </div>
        <div className="master-list-grid">
          <section className="master-list-card">
            <div className="panel-head">
              <h3>Plants</h3>
              <span className="eyebrow">{sortedPlants.length}</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPlants.length ? (
                    sortedPlants.map((plant) => (
                      <tr key={plant.id}>
                        <td>{plant.code}</td>
                        <td>{plant.name}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={2} className="empty-state-cell">
                        No plants created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="master-list-card">
            <div className="panel-head">
              <h3>Warehouses</h3>
              <span className="eyebrow">{sortedWarehouses.length}</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Plant</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedWarehouses.length ? (
                    sortedWarehouses.map((warehouse) => (
                      <tr key={warehouse.id}>
                        <td>{warehouse.warehouse_code}</td>
                        <td>{plantsById.get(warehouse.plant_id)?.code ?? "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={2} className="empty-state-cell">
                        No warehouses created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="master-list-card">
            <div className="panel-head">
              <h3>Storage locations</h3>
              <span className="eyebrow">{sortedStorageLocations.length}</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Warehouse</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedStorageLocations.length ? (
                    sortedStorageLocations.map((storageLocation) => (
                      <tr key={storageLocation.id}>
                        <td>{storageLocation.storage_location_code}</td>
                        <td>{warehousesById.get(storageLocation.warehouse_id)?.warehouse_code ?? "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={2} className="empty-state-cell">
                        No storage locations created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="master-list-card">
            <div className="panel-head">
              <h3>Storage types</h3>
              <span className="eyebrow">{sortedStorageTypes.length}</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Location</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedStorageTypes.length ? (
                    sortedStorageTypes.map((storageType) => (
                      <tr key={storageType.id}>
                        <td>{storageType.storage_type_code}</td>
                        <td>{storageLocationsById.get(storageType.storage_location_id)?.storage_location_code ?? "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={2} className="empty-state-cell">
                        No storage types created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="master-list-card full-span">
            <div className="panel-head">
              <h3>Destination bins</h3>
              <span className="eyebrow">{sortedBins.length}</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Bin</th>
                    <th>Storage type</th>
                    <th>Storage location</th>
                    <th>Warehouse</th>
                    <th>Plant</th>
                  </tr>
                </thead>
                <tbody>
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
                          <td>{bin.bin_code}</td>
                          <td>{storageType?.storage_type_code ?? "-"}</td>
                          <td>{storageLocation?.storage_location_code ?? "-"}</td>
                          <td>{warehouse?.warehouse_code ?? "-"}</td>
                          <td>{plant?.code ?? "-"}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="empty-state-cell">
                        No destination bins created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </article>
    </section>
  );
}
