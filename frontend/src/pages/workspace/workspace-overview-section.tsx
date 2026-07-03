import type { EmptyBinPublic, WorkspaceDashboardSummary } from "../../types/api";
import type { OccupiedBinSummary } from "./workspace-types";

interface WorkspaceOverviewSectionProps {
  canViewInventory: boolean;
  dashboardSummary: WorkspaceDashboardSummary | null;
  emptyBins: EmptyBinPublic[];
  occupiedBinCount: number;
  occupiedBinSummaries: OccupiedBinSummary[];
  pendingPrintItemsCount: number;
  putawayTasksCount: number;
}

interface DashboardCard {
  key: string;
  badge: string;
  eyebrow: string;
  title: string;
  value: number | string;
  detail: string;
  tone: "blue" | "teal" | "amber" | "rose" | "slate";
}

interface DashboardSection {
  title: string;
  subtitle: string;
  meta?: string;
  cards: DashboardCard[];
}

function formatCardValue(value: number | string): string {
  return typeof value === "number" ? value.toLocaleString() : value;
}

function formatGeneratedAt(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString();
}

function renderFallbackMetrics(
  canViewInventory: boolean,
  emptyBins: EmptyBinPublic[],
  occupiedBinCount: number,
  pendingPrintItemsCount: number,
  putawayTasksCount: number,
) {
  return (
    <>
      <div className="inline-note">
        Live dashboard summary is still loading. Showing counters from the workspace panels already fetched.
      </div>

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
          <small>Open putaway movements</small>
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
    </>
  );
}

export function WorkspaceOverviewSection({
  canViewInventory,
  dashboardSummary,
  emptyBins,
  occupiedBinCount,
  occupiedBinSummaries,
  pendingPrintItemsCount,
  putawayTasksCount,
}: WorkspaceOverviewSectionProps) {
  const emptyBinTotal = dashboardSummary?.hierarchy.empty_bins_total ?? emptyBins.length;
  const occupiedBinTotal = dashboardSummary?.hierarchy.occupied_bins_total ?? occupiedBinCount;

  const openQueueTotal = dashboardSummary
    ? dashboardSummary.operations.open_goods_receipts_total
      + dashboardSummary.operations.putaway_tasks_open
      + dashboardSummary.operations.issue_tasks_open
      + dashboardSummary.operations.transfer_documents_open
      + dashboardSummary.operations.return_documents_open
      + dashboardSummary.operations.inventory_counts_open
    : pendingPrintItemsCount + putawayTasksCount;

  const heroCards: DashboardCard[] = dashboardSummary
    ? [
        {
          key: "hero-warehouses",
          badge: "WH",
          eyebrow: "Structure",
          title: "Active Warehouses",
          value: `${dashboardSummary.hierarchy.warehouses_active} / ${dashboardSummary.hierarchy.warehouses_total}`,
          detail: "Warehouses active across your internal structure.",
          tone: "blue",
        },
        {
          key: "hero-bins",
          badge: "BIN",
          eyebrow: "Capacity",
          title: canViewInventory ? "Empty Bins Ready" : "Active Bins",
          value: canViewInventory ? emptyBinTotal : `${dashboardSummary.hierarchy.bins_active} / ${dashboardSummary.hierarchy.bins_total}`,
          detail: canViewInventory
            ? `${occupiedBinTotal} bins currently holding stock.`
            : "Bin-level stock visibility is hidden for this role.",
          tone: "teal",
        },
        {
          key: "hero-stock",
          badge: canViewInventory ? "QTY" : "MAT",
          eyebrow: canViewInventory ? "Stock" : "Master Data",
          title: canViewInventory ? "Available Quantity" : "Active Materials",
          value: canViewInventory
            ? dashboardSummary.stock.available_qty_total
            : `${dashboardSummary.master_data.materials_active} / ${dashboardSummary.master_data.materials_total}`,
          detail: canViewInventory
            ? `${dashboardSummary.stock.allocated_qty_total} allocated and ${dashboardSummary.stock.blocked_qty_total} blocked.`
            : "Materials available in the internal master list.",
          tone: "amber",
        },
        {
          key: "hero-queue",
          badge: "OPS",
          eyebrow: "Operations",
          title: "Open Warehouse Queue",
          value: openQueueTotal,
          detail: `${dashboardSummary.operations.pending_labels_total} label items and ${dashboardSummary.operations.inventory_counts_open} open inventory counts.`,
          tone: "rose",
        },
      ]
    : [];

  const structureCards: DashboardCard[] = dashboardSummary
    ? [
        {
          key: "structure-warehouses",
          badge: "WH",
          eyebrow: "Structure",
          title: "Warehouses",
          value: dashboardSummary.hierarchy.warehouses_total,
          detail: `${dashboardSummary.hierarchy.warehouses_active} active warehouses.`,
          tone: "blue",
        },
        {
          key: "structure-locations",
          badge: "SL",
          eyebrow: "Structure",
          title: "Storage Locations",
          value: dashboardSummary.hierarchy.storage_locations_total,
          detail: `${dashboardSummary.hierarchy.storage_locations_active} active locations.`,
          tone: "teal",
        },
        {
          key: "structure-types",
          badge: "ST",
          eyebrow: "Structure",
          title: "Storage Types",
          value: dashboardSummary.hierarchy.storage_types_total,
          detail: `${dashboardSummary.hierarchy.storage_types_active} active storage types.`,
          tone: "amber",
        },
        {
          key: "structure-bins",
          badge: "BN",
          eyebrow: "Structure",
          title: "Bins",
          value: dashboardSummary.hierarchy.bins_total,
          detail: `${dashboardSummary.hierarchy.bins_active} bins active for operations.`,
          tone: "slate",
        },
      ]
    : [];

  const masterDataCards: DashboardCard[] = dashboardSummary
    ? [
        {
          key: "master-users",
          badge: "USR",
          eyebrow: "Master Data",
          title: "Users",
          value: dashboardSummary.master_data.users_total,
          detail: `${dashboardSummary.master_data.users_active} active internal users.`,
          tone: "blue",
        },
        {
          key: "master-materials",
          badge: "MAT",
          eyebrow: "Master Data",
          title: "Materials",
          value: dashboardSummary.master_data.materials_total,
          detail: `${dashboardSummary.master_data.materials_active} active materials.`,
          tone: "teal",
        },
        {
          key: "master-suppliers",
          badge: "SUP",
          eyebrow: "Master Data",
          title: "Suppliers",
          value: dashboardSummary.master_data.suppliers_total,
          detail: `${dashboardSummary.master_data.suppliers_active} active suppliers.`,
          tone: "amber",
        },
        {
          key: "master-su",
          badge: "SU",
          eyebrow: "Master Data",
          title: "Storage Units",
          value: dashboardSummary.master_data.storage_units_total,
          detail: `${dashboardSummary.master_data.storage_units_locked} currently locked.`,
          tone: "rose",
        },
      ]
    : [];

  const stockCards: DashboardCard[] = dashboardSummary && canViewInventory
    ? [
        {
          key: "stock-positions",
          badge: "POS",
          eyebrow: "Stock",
          title: "Stock Positions",
          value: dashboardSummary.stock.stock_positions_total,
          detail: `${dashboardSummary.stock.materials_in_stock_total} materials currently in stock.`,
          tone: "blue",
        },
        {
          key: "stock-available",
          badge: "AVL",
          eyebrow: "Stock",
          title: "Available Qty",
          value: dashboardSummary.stock.available_qty_total,
          detail: `${dashboardSummary.stock.allocated_qty_total} allocated quantity.`,
          tone: "teal",
        },
        {
          key: "stock-batches",
          badge: "BAT",
          eyebrow: "Stock",
          title: "Batches In Stock",
          value: dashboardSummary.stock.batches_in_stock_total,
          detail: `${dashboardSummary.stock.storage_units_in_stock_total} storage units carrying stock.`,
          tone: "amber",
        },
        {
          key: "stock-blocked",
          badge: "BLK",
          eyebrow: "Stock",
          title: "Blocked Qty",
          value: dashboardSummary.stock.blocked_qty_total,
          detail: "Inventory currently blocked or reserved from use.",
          tone: "rose",
        },
      ]
    : [];

  const operationsCards: DashboardCard[] = dashboardSummary
    ? [
        {
          key: "ops-labels",
          badge: "LBL",
          eyebrow: "Operations",
          title: "Pending Labels",
          value: dashboardSummary.operations.pending_labels_total,
          detail: "GR and putaway items waiting for print.",
          tone: "amber",
        },
        {
          key: "ops-gr",
          badge: "GR",
          eyebrow: "Operations",
          title: "Goods Receipts",
          value: dashboardSummary.operations.goods_receipts_total,
          detail: `${dashboardSummary.operations.open_goods_receipts_total} goods receipt documents still open.`,
          tone: "blue",
        },
        {
          key: "ops-putaway",
          badge: "PA",
          eyebrow: "Operations",
          title: "Putaway Tasks",
          value: dashboardSummary.operations.putaway_tasks_open,
          detail: "Open inbound movements waiting for bin confirmation.",
          tone: "teal",
        },
        {
          key: "ops-issue",
          badge: "ISS",
          eyebrow: "Operations",
          title: "Issue Tasks",
          value: dashboardSummary.operations.issue_tasks_open,
          detail: "Open outbound picks and issue confirmations.",
          tone: "slate",
        },
        {
          key: "ops-transfer",
          badge: "TRN",
          eyebrow: "Operations",
          title: "Transfers Open",
          value: dashboardSummary.operations.transfer_documents_open,
          detail: "Bin and plant transfer documents needing action.",
          tone: "blue",
        },
        {
          key: "ops-returns",
          badge: "RET",
          eyebrow: "Operations",
          title: "Returns Open",
          value: dashboardSummary.operations.return_documents_open,
          detail: "Order, reservation, and supplier returns in process.",
          tone: "rose",
        },
        {
          key: "ops-counts",
          badge: "PIC",
          eyebrow: "Operations",
          title: "Inventory Counts",
          value: dashboardSummary.operations.inventory_counts_open,
          detail: "Inventory count sessions still open for counting or verification.",
          tone: "teal",
        },
      ]
    : [];

  const sections: DashboardSection[] = dashboardSummary
    ? [
        {
          title: "Structure",
          subtitle: "Warehouse hierarchy currently available to operations.",
          meta: `Live at ${formatGeneratedAt(dashboardSummary.generated_at)}`,
          cards: structureCards,
        },
        {
          title: "Master Data",
          subtitle: "Internal warehouse master records used by the user workspace.",
          cards: masterDataCards,
        },
        ...(canViewInventory
          ? [
              {
                title: "Stock Snapshot",
                subtitle: "Live internal stock positions across bins, batches, and storage units.",
                cards: stockCards,
              },
            ]
          : []),
        {
          title: "Operations Queue",
          subtitle: "Live warehouse documents and tasks that still need action.",
          cards: operationsCards,
        },
      ]
    : [];

  return (
    <div className="wms-overview">
      {dashboardSummary ? (
        <>
          <section className="wms-dashboard-hero" aria-label="Warehouse summary highlights">
            {heroCards.map((card) => (
              <article key={card.key} className={`wms-hero-card wms-tone-${card.tone}`}>
                <span className="wms-card-badge">{card.badge}</span>
                <span className="wms-card-eyebrow">{card.eyebrow}</span>
                <h3>{card.title}</h3>
                <strong>{formatCardValue(card.value)}</strong>
                <p>{card.detail}</p>
              </article>
            ))}
          </section>

          <div className="wms-dashboard-sections">
            {sections.map((section) => (
              <section key={section.title} className="desktop-panel wms-dashboard-panel">
                <div className="panel-head wms-dashboard-panel__head">
                  <div>
                    <h3>{section.title}</h3>
                    <p className="muted-copy">{section.subtitle}</p>
                  </div>
                  {section.meta ? <span className="table-caption">{section.meta}</span> : null}
                </div>

                <div className="wms-dashboard-card-grid">
                  {section.cards.map((card) => (
                    <article key={card.key} className={`wms-stat-card wms-tone-${card.tone}`}>
                      <div className="wms-stat-card__head">
                        <span className="wms-card-badge">{card.badge}</span>
                        <span className="wms-card-eyebrow">{card.eyebrow}</span>
                      </div>
                      <h4>{card.title}</h4>
                      <strong>{formatCardValue(card.value)}</strong>
                      <p>{card.detail}</p>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      ) : (
        renderFallbackMetrics(
          canViewInventory,
          emptyBins,
          occupiedBinCount,
          pendingPrintItemsCount,
          putawayTasksCount,
        )
      )}

      {!canViewInventory ? (
        <div className="inline-note">
          Inventory visibility is hidden for this role. Enable `warehouse_ops.inventory.view` to show bin availability,
          stock quantities, and stock-position cards.
        </div>
      ) : null}

      <section className="wms-overview-grid">
        <article className="desktop-panel wms-table-panel">
          <div className="panel-head">
            <div>
              <h3>Empty Bin Preview</h3>
              <p className="muted-copy">Bins available for putaway or transfer.</p>
            </div>
            <span className="table-caption">{emptyBinTotal} available</span>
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
            <span className="table-caption">{occupiedBinTotal} stocked</span>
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
