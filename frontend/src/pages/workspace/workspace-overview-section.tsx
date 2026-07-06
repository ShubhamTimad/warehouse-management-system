import { Fragment } from "react";
import type {
  EmptyBinPublic,
  WarehouseDocumentPublic,
  WorkspaceDashboardSummary,
} from "../../types/api";
import { WorkspaceIcon, type WorkspaceIconName } from "./workspace-icons";
import { formatDate, StatusBadge } from "./workspace-shared";
import type { OccupiedBinSummary } from "./workspace-types";

interface WorkspaceOverviewSectionProps {
  canViewInventory: boolean;
  dashboardSummary: WorkspaceDashboardSummary | null;
  emptyBins: EmptyBinPublic[];
  goodsReceipts: WarehouseDocumentPublic[];
  occupiedBinCount: number;
  occupiedBinSummaries: OccupiedBinSummary[];
  pendingPrintItemsCount: number;
  putawayTasksCount: number;
}

interface OverviewMetricCard {
  key: string;
  icon: WorkspaceIconName;
  label: string;
  value: number | string;
  tone: "blue" | "green" | "amber" | "violet";
}

const FLOW_STEPS = [
  { step: "1", label: "Goods Receipt", detail: "Receive items", tone: "blue" as const, icon: "goods-receipt" as const },
  { step: "2", label: "Label Print", detail: "Print labels", tone: "blue" as const, icon: "label-print" as const },
  { step: "3", label: "Putaway", detail: "Put items in bin", tone: "blue" as const, icon: "putaway" as const },
  { step: "4", label: "Stock Available", detail: "Available in bin", tone: "blue" as const, icon: "cube" as const },
  {
    step: "5",
    label: "Transfer / Issue / Return",
    detail: "Move or issue stock",
    tone: "blue" as const,
    icon: "bin-transfer" as const,
  },
];

function formatMetricValue(value: number | string): string {
  if (typeof value === "number") {
    return value.toLocaleString();
  }

  const parsed = Number.parseFloat(value);
  if (Number.isFinite(parsed)) {
    return Number.isInteger(parsed)
      ? parsed.toLocaleString()
      : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }

  return value;
}

function sortRecentGoodsReceipts(rows: WarehouseDocumentPublic[]): WarehouseDocumentPublic[] {
  return [...rows]
    .sort((left, right) => {
      const leftDate = Date.parse(left.posting_date ?? left.created_at);
      const rightDate = Date.parse(right.posting_date ?? right.created_at);
      return rightDate - leftDate;
    })
    .slice(0, 4);
}

export function WorkspaceOverviewSection({
  canViewInventory,
  dashboardSummary,
  emptyBins,
  goodsReceipts,
  occupiedBinCount,
  occupiedBinSummaries,
  pendingPrintItemsCount,
  putawayTasksCount,
}: WorkspaceOverviewSectionProps) {
  const emptyBinTotal = dashboardSummary?.hierarchy.empty_bins_total ?? emptyBins.length;
  const occupiedBinTotal = dashboardSummary?.hierarchy.occupied_bins_total ?? occupiedBinCount;
  const storageUnitStockTotal = canViewInventory
    ? dashboardSummary?.stock.storage_units_in_stock_total ?? "-"
    : dashboardSummary?.master_data.storage_units_total ?? "-";
  const pendingPutawayTotal = dashboardSummary?.operations.putaway_tasks_open ?? putawayTasksCount;
  const recentGoodsReceiptRows = sortRecentGoodsReceipts(goodsReceipts);

  const metricCards: OverviewMetricCard[] = [
    {
      key: "empty-bins",
      icon: "empty-bin",
      label: "Empty Bins",
      value: canViewInventory ? emptyBinTotal : "-",
      tone: "blue",
    },
    {
      key: "bins-in-use",
      icon: "bins-in-use",
      label: "Bins In Use",
      value: canViewInventory ? occupiedBinTotal : "-",
      tone: "green",
    },
    {
      key: "total-stock",
      icon: "cube",
      label: "Total Stock (SU)",
      value: storageUnitStockTotal,
      tone: "amber",
    },
    {
      key: "pending-putaway",
      icon: "physical-inventory",
      label: "Pending Putaway",
      value: pendingPutawayTotal,
      tone: "violet",
    },
  ];

  return (
    <div className="wms-overview">
      {!dashboardSummary ? (
        <div className="inline-note">
          Live dashboard summary is still loading. Showing the workspace counters already available in this session.
        </div>
      ) : null}

      {!canViewInventory ? (
        <div className="inline-note">
          Inventory visibility is hidden for this role. Stock and bin cards show only the values allowed by current permissions.
        </div>
      ) : null}

      <section className="desktop-panel wms-journey-panel" aria-label="Warehouse process flow">
        <div className="wms-flow-track">
          {FLOW_STEPS.map((step, index) => (
            <Fragment key={step.step}>
              <article
                className={
                  index === 0
                    ? `wms-flow-step wms-flow-step--${step.tone} is-active`
                    : `wms-flow-step wms-flow-step--${step.tone}`
                }
              >
                <span className="wms-flow-step__count">{step.step}</span>
                <span className="wms-flow-step__icon">
                  <WorkspaceIcon name={step.icon} />
                </span>
                <div className="wms-flow-step__copy">
                  <strong>{step.label}</strong>
                  <small>{step.detail}</small>
                </div>
              </article>
              {index < FLOW_STEPS.length - 1 ? (
                <span className="wms-flow-step__divider" aria-hidden="true">
                  <WorkspaceIcon name="arrow-right" />
                </span>
              ) : null}
            </Fragment>
          ))}
        </div>
      </section>

      <section className="wms-dashboard-kpis" aria-label="Warehouse KPI cards">
        {metricCards.map((card) => (
          <article key={card.key} className={`wms-dashboard-kpi wms-dashboard-kpi--${card.tone}`}>
            <span className="wms-dashboard-kpi__icon">
              <WorkspaceIcon name={card.icon} />
            </span>
            <div className="wms-dashboard-kpi__copy">
              <strong>{formatMetricValue(card.value)}</strong>
              <span>{card.label}</span>
              <small className="wms-inline-link">
                View details
                <WorkspaceIcon name="arrow-right" />
              </small>
            </div>
          </article>
        ))}
      </section>

      <section className="wms-overview-layout">
        <div className="wms-overview-layout__main">
          <article className="desktop-panel wms-table-panel">
            <div className="panel-head wms-panel-head">
              <div className="wms-panel-heading">
                <span className="wms-panel-heading__icon">
                  <WorkspaceIcon name="empty-bin" />
                </span>
                <div>
                  <h3>Empty Bin Preview</h3>
                </div>
              </div>
              <span className="table-caption">{canViewInventory ? `${emptyBinTotal} available` : "Hidden"}</span>
            </div>

            {canViewInventory ? (
              <div className="data-table compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>Bin</th>
                      <th>Storage Type</th>
                      <th>Warehouse</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {emptyBins.length > 0 ? (
                      emptyBins.slice(0, 5).map((bin) => (
                        <tr key={bin.bin_id}>
                          <td>
                            <strong>{bin.bin_code}</strong>
                            <div>{bin.bin_name}</div>
                          </td>
                          <td>{bin.storage_type_code}</td>
                          <td>{bin.warehouse_code}</td>
                          <td>
                            <span className="wms-inline-pill wms-inline-pill--success">Empty</span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4}>No empty bins are currently visible.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted-copy">Inventory visibility is hidden for this role.</p>
            )}
            <div className="wms-table-panel__footer">
              <span className="wms-inline-link">
                View all empty bins
                <WorkspaceIcon name="arrow-right" />
              </span>
            </div>
          </article>

          <article className="desktop-panel wms-table-panel">
            <div className="panel-head wms-panel-head">
              <div className="wms-panel-heading">
                <span className="wms-panel-heading__icon">
                  <WorkspaceIcon name="issue-document" />
                </span>
                <div>
                  <h3>Recent Goods Receipts</h3>
                </div>
              </div>
              <span className="wms-inline-link">
                View all
                <WorkspaceIcon name="arrow-right" />
              </span>
            </div>

            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>GR No.</th>
                    <th>Supplier</th>
                    <th>Receipt Date</th>
                    <th>Items (SU)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentGoodsReceiptRows.length > 0 ? (
                    recentGoodsReceiptRows.map((document) => (
                      <tr key={document.id}>
                        <td>
                          <strong className="wms-linkish">{document.document_no}</strong>
                        </td>
                        <td>{document.supplier_name ?? document.supplier_code ?? "-"}</td>
                        <td>{formatDate(document.posting_date)}</td>
                        <td>{formatMetricValue(document.total_quantity || String(document.item_count))}</td>
                        <td>
                          <StatusBadge status={document.status} />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5}>No goods receipt documents are loaded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        <div className="wms-overview-layout__side">
          <article className="desktop-panel wms-table-panel wms-table-panel--tall">
            <div className="panel-head wms-panel-head">
              <div className="wms-panel-heading">
                <span className="wms-panel-heading__icon">
                  <WorkspaceIcon name="bins-in-use" />
                </span>
                <div>
                  <h3>Bins Currently in Use</h3>
                </div>
              </div>
              <span className="table-caption">{canViewInventory ? `${occupiedBinTotal} stocked` : "Hidden"}</span>
            </div>

            {canViewInventory ? (
              <div className="data-table compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>Bin</th>
                      <th>Warehouse</th>
                      <th>Materials (SU)</th>
                      <th>Positions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {occupiedBinSummaries.length > 0 ? (
                      occupiedBinSummaries.slice(0, 6).map((bin) => (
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
            <div className="wms-table-panel__footer">
              <span className="wms-inline-link">
                View all bins in use
                <WorkspaceIcon name="arrow-right" />
              </span>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
