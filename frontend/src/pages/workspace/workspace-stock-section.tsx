import { useMemo, useState } from "react";

import type { EmptyBinPublic, InventoryQuantPublic } from "../../types/api";

interface WorkspaceStockSectionProps {
  activePage: "stock-view" | "empty-bins";
  emptyBins: EmptyBinPublic[];
  inventoryQuants: InventoryQuantPublic[];
  stockMaterialCount: number;
  warehouseCoverageCount: number;
}

interface StockFilters {
  search: string;
  plant: string;
  warehouse: string;
  storageType: string;
}

interface EmptyBinFilters extends StockFilters {
  storageLocation: string;
}

const DEFAULT_STOCK_FILTERS: StockFilters = {
  search: "",
  plant: "",
  warehouse: "",
  storageType: "",
};

const DEFAULT_EMPTY_BIN_FILTERS: EmptyBinFilters = {
  search: "",
  plant: "",
  warehouse: "",
  storageType: "",
  storageLocation: "",
};

function distinctValues(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value))),
  ).sort((left, right) => left.localeCompare(right));
}

function matchesSearch(values: Array<string | null | undefined>, query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return true;
  }

  return values.some((value) => value?.toLowerCase().includes(normalizedQuery));
}

export function WorkspaceStockSection({
  activePage,
  emptyBins,
  inventoryQuants,
  stockMaterialCount,
  warehouseCoverageCount,
}: WorkspaceStockSectionProps) {
  const [stockFilters, setStockFilters] = useState<StockFilters>(DEFAULT_STOCK_FILTERS);
  const [emptyBinFilters, setEmptyBinFilters] = useState<EmptyBinFilters>(DEFAULT_EMPTY_BIN_FILTERS);
  const [isStockFilterOpen, setIsStockFilterOpen] = useState(false);
  const [isEmptyBinFilterOpen, setIsEmptyBinFilterOpen] = useState(false);

  const stockPlantOptions = useMemo(
    () => distinctValues(inventoryQuants.map((quant) => quant.plant_code)),
    [inventoryQuants],
  );
  const stockWarehouseOptions = useMemo(
    () => distinctValues(inventoryQuants.map((quant) => quant.warehouse_code)),
    [inventoryQuants],
  );
  const stockStorageTypeOptions = useMemo(
    () => distinctValues(inventoryQuants.map((quant) => quant.storage_type_code)),
    [inventoryQuants],
  );

  const filteredInventoryQuants = useMemo(
    () =>
      inventoryQuants.filter((quant) => {
        const matchesText = matchesSearch(
          [
            quant.material_code,
            quant.material_name,
            quant.bin_code,
            quant.batch_code,
            quant.su_no,
            quant.warehouse_code,
            quant.storage_type_code,
            quant.plant_code,
          ],
          stockFilters.search,
        );

        return (
          matchesText &&
          (!stockFilters.plant || quant.plant_code === stockFilters.plant) &&
          (!stockFilters.warehouse || quant.warehouse_code === stockFilters.warehouse) &&
          (!stockFilters.storageType || quant.storage_type_code === stockFilters.storageType)
        );
      }),
    [inventoryQuants, stockFilters],
  );

  const stockActiveFilterCount =
    Number(Boolean(stockFilters.search.trim())) +
    Number(Boolean(stockFilters.plant)) +
    Number(Boolean(stockFilters.warehouse)) +
    Number(Boolean(stockFilters.storageType));

  const emptyBinPlantOptions = useMemo(
    () => distinctValues(emptyBins.map((bin) => bin.plant_code)),
    [emptyBins],
  );
  const emptyBinWarehouseOptions = useMemo(
    () => distinctValues(emptyBins.map((bin) => bin.warehouse_code)),
    [emptyBins],
  );
  const emptyBinStorageTypeOptions = useMemo(
    () => distinctValues(emptyBins.map((bin) => bin.storage_type_code)),
    [emptyBins],
  );
  const emptyBinStorageLocationOptions = useMemo(
    () => distinctValues(emptyBins.map((bin) => bin.storage_location_code)),
    [emptyBins],
  );

  const filteredEmptyBins = useMemo(
    () =>
      emptyBins.filter((bin) => {
        const matchesText = matchesSearch(
          [
            bin.bin_code,
            bin.bin_name,
            bin.warehouse_code,
            bin.warehouse_name,
            bin.storage_type_code,
            bin.storage_location_code,
            bin.plant_code,
          ],
          emptyBinFilters.search,
        );

        return (
          matchesText &&
          (!emptyBinFilters.plant || bin.plant_code === emptyBinFilters.plant) &&
          (!emptyBinFilters.warehouse || bin.warehouse_code === emptyBinFilters.warehouse) &&
          (!emptyBinFilters.storageType || bin.storage_type_code === emptyBinFilters.storageType) &&
          (!emptyBinFilters.storageLocation || bin.storage_location_code === emptyBinFilters.storageLocation)
        );
      }),
    [emptyBins, emptyBinFilters],
  );

  const emptyBinActiveFilterCount =
    Number(Boolean(emptyBinFilters.search.trim())) +
    Number(Boolean(emptyBinFilters.plant)) +
    Number(Boolean(emptyBinFilters.warehouse)) +
    Number(Boolean(emptyBinFilters.storageType)) +
    Number(Boolean(emptyBinFilters.storageLocation));

  const emptyBinWarehouseCount = useMemo(
    () => new Set(emptyBins.map((bin) => bin.warehouse_code)).size,
    [emptyBins],
  );
  const emptyBinPlantCount = useMemo(
    () => new Set(emptyBins.map((bin) => bin.plant_code)).size,
    [emptyBins],
  );

  return activePage === "stock-view" ? (
    <div className="stacked-blocks workspace-stage">
      <section className={`gr-filter-shell${isStockFilterOpen ? "" : " gr-filter-shell--collapsed"}`}>
        <div className="panel-head gr-filter-shell__head">
          <div>
            <h3>Bin Stock</h3>
            <p className="muted-copy">Search live stock by material, bin, warehouse, or storage type.</p>
          </div>
          <div className="gr-filter-shell__meta">
            <span className="table-caption">
              {filteredInventoryQuants.length} of {inventoryQuants.length} rows
            </span>
            <span className="table-caption">{stockMaterialCount} materials</span>
            <span className="table-caption">{warehouseCoverageCount} warehouses</span>
            <span className="table-caption">
              {stockActiveFilterCount > 0 ? `${stockActiveFilterCount} active filters` : "All stock visible"}
            </span>
            <button
              type="button"
              className="secondary-button secondary-button--compact gr-filter-shell__toggle"
              onClick={() => setIsStockFilterOpen((current) => !current)}
              aria-expanded={isStockFilterOpen}
            >
              {isStockFilterOpen ? "Collapse Filters" : "Expand Filters"}
            </button>
          </div>
        </div>

        {isStockFilterOpen ? (
          <>
            <div className="gr-filter-grid">
              <label>
                <span>Search</span>
                <input
                  type="search"
                  value={stockFilters.search}
                  onChange={(event) =>
                    setStockFilters((current) => ({
                      ...current,
                      search: event.target.value,
                    }))
                  }
                  placeholder="Search material, bin, batch, or storage unit"
                />
              </label>
              <label>
                <span>Plant</span>
                <select
                  value={stockFilters.plant}
                  onChange={(event) =>
                    setStockFilters((current) => ({
                      ...current,
                      plant: event.target.value,
                    }))
                  }
                >
                  <option value="">All plants</option>
                  {stockPlantOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Warehouse</span>
                <select
                  value={stockFilters.warehouse}
                  onChange={(event) =>
                    setStockFilters((current) => ({
                      ...current,
                      warehouse: event.target.value,
                    }))
                  }
                >
                  <option value="">All warehouses</option>
                  {stockWarehouseOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Storage Type</span>
                <select
                  value={stockFilters.storageType}
                  onChange={(event) =>
                    setStockFilters((current) => ({
                      ...current,
                      storageType: event.target.value,
                    }))
                  }
                >
                  <option value="">All storage types</option>
                  {stockStorageTypeOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="gr-filter-actions">
              <button
                type="button"
                className="secondary-button secondary-button--compact"
                onClick={() => setStockFilters(DEFAULT_STOCK_FILTERS)}
                disabled={stockActiveFilterCount === 0}
              >
                Reset
              </button>
            </div>
          </>
        ) : null}
      </section>

      <section className="gr-table-shell">
        <div className="panel-head panel-head--compact">
          <div>
            <h3>Stock List</h3>
            <p className="muted-copy">Available stock positions grouped for easy desktop review.</p>
          </div>
          <span className="table-caption">{filteredInventoryQuants.length} visible rows</span>
        </div>

        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Warehouse / Plant</th>
                <th>Storage / Bin</th>
                <th>Available Qty</th>
                <th>Batch / SU</th>
              </tr>
            </thead>
            <tbody>
              {filteredInventoryQuants.length > 0 ? (
                filteredInventoryQuants.map((quant) => (
                  <tr key={quant.id}>
                    <td>
                      <strong>{quant.material_code}</strong>
                      <div>{quant.material_name}</div>
                    </td>
                    <td>
                      <strong>{quant.warehouse_code ?? "-"}</strong>
                      <div>{quant.plant_code ?? "-"}</div>
                    </td>
                    <td>
                      <strong>{quant.bin_code ?? "-"}</strong>
                      <div>{quant.storage_type_code ?? "-"}</div>
                    </td>
                    <td>
                      <strong>
                        {quant.available_qty} {quant.uom}
                      </strong>
                      <div>
                        Allocated {quant.allocated_qty} | Blocked {quant.blocked_qty}
                      </div>
                    </td>
                    <td>
                      <strong>{quant.batch_code ?? "-"}</strong>
                      <div>{quant.su_no ?? "-"}</div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5}>No stock rows match the selected filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  ) : (
    <div className="stacked-blocks workspace-stage">
      <section className={`gr-filter-shell${isEmptyBinFilterOpen ? "" : " gr-filter-shell--collapsed"}`}>
        <div className="panel-head gr-filter-shell__head">
          <div>
            <h3>Empty Bins</h3>
            <p className="muted-copy">Search free bins available for future putaway and transfer activity.</p>
          </div>
          <div className="gr-filter-shell__meta">
            <span className="table-caption">
              {filteredEmptyBins.length} of {emptyBins.length} bins
            </span>
            <span className="table-caption">{emptyBinWarehouseCount} warehouses</span>
            <span className="table-caption">{emptyBinPlantCount} plants</span>
            <span className="table-caption">
              {emptyBinActiveFilterCount > 0 ? `${emptyBinActiveFilterCount} active filters` : "All empty bins visible"}
            </span>
            <button
              type="button"
              className="secondary-button secondary-button--compact gr-filter-shell__toggle"
              onClick={() => setIsEmptyBinFilterOpen((current) => !current)}
              aria-expanded={isEmptyBinFilterOpen}
            >
              {isEmptyBinFilterOpen ? "Collapse Filters" : "Expand Filters"}
            </button>
          </div>
        </div>

        {isEmptyBinFilterOpen ? (
          <>
            <div className="gr-filter-grid">
              <label>
                <span>Search</span>
                <input
                  type="search"
                  value={emptyBinFilters.search}
                  onChange={(event) =>
                    setEmptyBinFilters((current) => ({
                      ...current,
                      search: event.target.value,
                    }))
                  }
                  placeholder="Search bin, warehouse, or storage type"
                />
              </label>
              <label>
                <span>Plant</span>
                <select
                  value={emptyBinFilters.plant}
                  onChange={(event) =>
                    setEmptyBinFilters((current) => ({
                      ...current,
                      plant: event.target.value,
                    }))
                  }
                >
                  <option value="">All plants</option>
                  {emptyBinPlantOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Warehouse</span>
                <select
                  value={emptyBinFilters.warehouse}
                  onChange={(event) =>
                    setEmptyBinFilters((current) => ({
                      ...current,
                      warehouse: event.target.value,
                    }))
                  }
                >
                  <option value="">All warehouses</option>
                  {emptyBinWarehouseOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Storage Type</span>
                <select
                  value={emptyBinFilters.storageType}
                  onChange={(event) =>
                    setEmptyBinFilters((current) => ({
                      ...current,
                      storageType: event.target.value,
                    }))
                  }
                >
                  <option value="">All storage types</option>
                  {emptyBinStorageTypeOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Storage Location</span>
                <select
                  value={emptyBinFilters.storageLocation}
                  onChange={(event) =>
                    setEmptyBinFilters((current) => ({
                      ...current,
                      storageLocation: event.target.value,
                    }))
                  }
                >
                  <option value="">All storage locations</option>
                  {emptyBinStorageLocationOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="gr-filter-actions">
              <button
                type="button"
                className="secondary-button secondary-button--compact"
                onClick={() => setEmptyBinFilters(DEFAULT_EMPTY_BIN_FILTERS)}
                disabled={emptyBinActiveFilterCount === 0}
              >
                Reset
              </button>
            </div>
          </>
        ) : null}
      </section>

      <section className="gr-table-shell">
        <div className="panel-head panel-head--compact">
          <div>
            <h3>Empty Bin List</h3>
            <p className="muted-copy">Free destinations ready for incoming stock.</p>
          </div>
          <span className="table-caption">{filteredEmptyBins.length} visible bins</span>
        </div>

        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Bin</th>
                <th>Warehouse / Plant</th>
                <th>Storage Type / Location</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmptyBins.length > 0 ? (
                filteredEmptyBins.map((bin) => (
                  <tr key={bin.bin_id}>
                    <td>
                      <strong>{bin.bin_code}</strong>
                      <div>{bin.bin_name}</div>
                    </td>
                    <td>
                      <strong>{bin.warehouse_code}</strong>
                      <div>{bin.plant_code}</div>
                    </td>
                    <td>
                      <strong>{bin.storage_type_code}</strong>
                      <div>{bin.storage_location_code}</div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3}>No empty bins match the selected filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
