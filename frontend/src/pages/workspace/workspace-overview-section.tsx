import type { EmptyBinPublic } from "../../types/api";
import type { OccupiedBinSummary } from "./workspace-types";

interface WorkspaceOverviewSectionProps {
  canViewInventory: boolean;
  emptyBins: EmptyBinPublic[];
  occupiedBinCount: number;
  occupiedBinSummaries: OccupiedBinSummary[];
  pendingPrintItemsCount: number;
  putawayTasksCount: number;
}

export function WorkspaceOverviewSection({
  canViewInventory,
  emptyBins,
  occupiedBinCount,
  occupiedBinSummaries,
  pendingPrintItemsCount,
  putawayTasksCount,
}: WorkspaceOverviewSectionProps) {
  return (
    <div className="wms-overview">
      <section className="wms-kpi-row" aria-label="Warehouse dashboard metrics">
        <article className="wms-kpi-card">
          <div className="wms-kpi-card__head">
            <span className="wms-kpi-icon">GR</span>
            <span>Pending Labels</span>
          </div>
          <strong>{pendingPrintItemsCount}</strong>
          <small>GR items waiting for label print</small>
        </article>

        <article className="wms-kpi-card">
          <div className="wms-kpi-card__head">
            <span className="wms-kpi-icon">PA</span>
            <span>Putaway Tasks</span>
          </div>
          <strong>{putawayTasksCount}</strong>
          <small>Open Putaway movements</small>
        </article>

        <article className="wms-kpi-card">
          <div className="wms-kpi-card__head">
            <span className="wms-kpi-icon">EB</span>
            <span>Empty Bins</span>
          </div>
          <strong>{canViewInventory ? emptyBins.length : "-"}</strong>
          <small>Ready to receive stock</small>
        </article>

        <article className="wms-kpi-card">
          <div className="wms-kpi-card__head">
            <span className="wms-kpi-icon">SB</span>
            <span>Bins In Use</span>
          </div>
          <strong>{canViewInventory ? occupiedBinCount : "-"}</strong>
          <small>Currently stocked bins</small>
        </article>
      </section>

      {!canViewInventory ? (
        <div className="inline-note">
          Inventory visibility is hidden for this role. Enable `warehouse_ops.inventory.view` to show bin availability
          and stock coverage.
        </div>
      ) : null}

      <section className="wms-overview-grid">
        <article className="desktop-panel wms-table-panel">
          <div className="panel-head">
            <div>
              <h3>Empty Bin Preview</h3>
              <p className="muted-copy">Bins available for putaway or transfer.</p>
            </div>
            <span className="table-caption">{emptyBins.length} available</span>
          </div>

          {canViewInventory ? (
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Bin</th>
                    <th>Storage Type</th>
                    <th>Warehouse</th>
                  </tr>
                </thead>
                <tbody>
                  {emptyBins.length ? (
                    emptyBins.slice(0, 5).map((bin) => (
                      <tr key={bin.bin_id}>
                        <td>
                          <strong>{bin.bin_code}</strong>
                          <div>{bin.bin_name}</div>
                        </td>
                        <td>{bin.storage_type_code}</td>
                        <td>{bin.warehouse_code}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3}>No empty bins are currently visible.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted-copy">Inventory visibility is hidden for this role.</p>
          )}
        </article>

        <article className="desktop-panel wms-table-panel">
          <div className="panel-head">
            <div>
              <h3>Bins Currently in Use</h3>
              <p className="muted-copy">Occupied bins with material positions.</p>
            </div>
            <span className="table-caption">{occupiedBinCount} stocked</span>
          </div>

          {canViewInventory ? (
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Bin</th>
                    <th>Warehouse</th>
                    <th>Materials</th>
                    <th>Positions</th>
                  </tr>
                </thead>
                <tbody>
                  {occupiedBinSummaries.length ? (
                    occupiedBinSummaries.slice(0, 5).map((bin) => (
                      <tr key={bin.key}>
                        <td>
                          <strong>{bin.binCode}</strong>
                          <div>{bin.storageTypeCode}</div>
                        </td>
                        <td>{bin.warehouseCode}</td>
                        <td>{bin.materialCount}</td>
                        <td>{bin.stockPositions}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4}>No occupied bins are currently visible.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted-copy">Inventory visibility is hidden for this role.</p>
          )}
        </article>
      </section>
    </div>
  );
}
