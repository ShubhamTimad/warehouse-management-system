import type { EmptyBinPublic, InventoryQuantPublic } from "../../types/api";

interface WorkspaceStockSectionProps {
  activePage: "stock-view" | "empty-bins";
  emptyBins: EmptyBinPublic[];
  inventoryQuants: InventoryQuantPublic[];
  stockMaterialCount: number;
  warehouseCoverageCount: number;
}

export function WorkspaceStockSection({
  activePage,
  emptyBins,
  inventoryQuants,
  stockMaterialCount,
  warehouseCoverageCount,
}: WorkspaceStockSectionProps) {
  return activePage === "stock-view" ? (
    <div className="desktop-grid desktop-grid--wide">
      <article className="desktop-panel">
        <div className="panel-head">
          <div>
            <h3>Bin Stock</h3>
            <p className="muted-copy">Desktop stock visibility after putaway posting.</p>
          </div>
          <span className="table-caption">{inventoryQuants.length} quant rows</span>
        </div>

        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Warehouse</th>
                <th>Storage Type</th>
                <th>Bin</th>
                <th>Available Quantity</th>
                <th>Batch / Storage Unit</th>
              </tr>
            </thead>
            <tbody>
              {inventoryQuants.map((quant) => (
                <tr key={quant.id}>
                  <td>
                    <strong>{quant.material_code}</strong>
                    <div>{quant.material_name}</div>
                  </td>
                  <td>{quant.warehouse_code ?? "-"}</td>
                  <td>{quant.storage_type_code ?? "-"}</td>
                  <td>{quant.bin_code ?? "-"}</td>
                  <td>
                    {quant.available_qty} {quant.uom}
                  </td>
                  <td>{quant.batch_code ?? quant.su_no ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <aside className="desktop-stack">
        <article className="desktop-panel">
          <div className="panel-head">
            <h3>Stock Insights</h3>
            <span className="table-caption">Warehouse readiness</span>
          </div>
          <div className="desktop-grid desktop-grid--dual">
            <div className="support-card">
              <span>Materials on Hand</span>
              <strong>{stockMaterialCount}</strong>
              <p>Distinct materials visible in the current warehouse stock snapshot.</p>
            </div>
            <div className="support-card">
              <span>Empty bins</span>
              <strong>{emptyBins.length}</strong>
              <p>Available warehouse bins ready to receive future stock movement.</p>
            </div>
          </div>
        </article>

        <article className="desktop-panel">
          <div className="panel-head">
            <h3>Supporting Empty Bin View</h3>
            <span className="table-caption">Bin availability</span>
          </div>
          <div className="data-table compact-table">
            <table>
              <thead>
                <tr>
                  <th>Bin</th>
                  <th>Storage Type</th>
                  <th>Warehouse</th>
                  <th>Plant</th>
                </tr>
              </thead>
              <tbody>
                {emptyBins.map((bin) => (
                  <tr key={bin.bin_id}>
                    <td>
                      <strong>{bin.bin_code}</strong>
                      <div>{bin.bin_name}</div>
                    </td>
                    <td>{bin.storage_type_code}</td>
                    <td>{bin.warehouse_code}</td>
                    <td>{bin.plant_code}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </aside>
    </div>
  ) : (
    <div className="desktop-grid desktop-grid--wide">
      <article className="desktop-panel">
        <div className="panel-head">
          <div>
            <h3>Empty Bins</h3>
            <p className="muted-copy">Review free bins available for future putaway and transfer activity.</p>
          </div>
          <span className="table-caption">{emptyBins.length} available bins</span>
        </div>
        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Bin</th>
                <th>Storage Type</th>
                <th>Warehouse</th>
                <th>Plant</th>
              </tr>
            </thead>
            <tbody>
              {emptyBins.map((bin) => (
                <tr key={bin.bin_id}>
                  <td>
                    <strong>{bin.bin_code}</strong>
                    <div>{bin.bin_name}</div>
                  </td>
                  <td>{bin.storage_type_code}</td>
                  <td>{bin.warehouse_code}</td>
                  <td>{bin.plant_code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <aside className="desktop-stack">
        <article className="desktop-panel">
          <div className="panel-head">
            <h3>Bin Readiness</h3>
            <span className="table-caption">Capacity summary</span>
          </div>
          <div className="desktop-grid desktop-grid--dual">
            <div className="support-card">
              <span>Empty bins</span>
              <strong>{emptyBins.length}</strong>
              <p>Free bins currently available to receive stock.</p>
            </div>
            <div className="support-card">
              <span>Quant rows</span>
              <strong>{inventoryQuants.length}</strong>
              <p>Current occupied stock positions visible in the warehouse snapshot.</p>
            </div>
          </div>
        </article>

        <article className="desktop-panel">
          <div className="panel-head">
            <h3>Current Stock Snapshot</h3>
            <span className="table-caption">Material coverage</span>
          </div>
          <div className="desktop-grid desktop-grid--dual">
            <div className="support-card">
              <span>Materials on Hand</span>
              <strong>{stockMaterialCount}</strong>
              <p>Distinct materials currently visible in available stock.</p>
            </div>
            <div className="support-card">
              <span>Warehouses Covered</span>
              <strong>{warehouseCoverageCount}</strong>
              <p>Warehouse locations represented in the current stock snapshot.</p>
            </div>
          </div>
        </article>
      </aside>
    </div>
  );
}
