/**
 * Shared dynamic import entry points for workspace sections.
 * Used by React.lazy and by hover/idle prefetch so navigation feels instant.
 */

const loaders = {
  overview: () => import("./workspace-overview-section"),
  goodsReceipts: () => import("@/features/goods-receipts/goods-receipt-list-section"),
  inbound: () => import("./workspace-inbound-section"),
  stock: () => import("./workspace-stock-section"),
  transfer: () => import("./workspace-transfer-section"),
  orders: () => import("@/features/orders/warehouse-order-section"),
  reservations: () => import("@/features/reservations/warehouse-reservation-section"),
  issue: () => import("./workspace-issue-section"),
  returnSection: () => import("./workspace-return-section"),
  physical: () => import("./workspace-physical-section"),
  reports: () => import("@/features/reports/warehouse-reports-view"),
  map: () => import("@/features/warehouse-map/warehouse-map-view"),
  admin: () => import("@/pages/admin-portal"),
  materials: () => import("@/features/admin/sections/material-master-section"),
};

const pending = new Map();

function preload(key) {
  const load = loaders[key];
  if (!load) return Promise.resolve();
  if (!pending.has(key)) {
    pending.set(
      key,
      load().catch((error) => {
        pending.delete(key);
        throw error;
      }),
    );
  }
  return pending.get(key);
}

const PAGE_TO_LOADER_KEY = {
  overview: "overview",
  "goods-receipts": "goodsReceipts",
  "quality-inspection": "inbound",
  "label-print": "inbound",
  reprint: "inbound",
  putaway: "inbound",
  "warehouse-map": "map",
  map: "map",
  "stock-view": "stock",
  "empty-bins": "stock",
  "empty-bin": "stock",
  "bin-transfer": "transfer",
  "storage-location-transfer": "transfer",
  "warehouse-transfer": "transfer",
  "transfer-order": "transfer",
  "plant-transfer": "transfer",
  "warehouse-orders": "orders",
  "warehouse-order": "orders",
  "warehouse-reservations": "reservations",
  "warehouse-reservation": "reservations",
  "issue-documents": "issue",
  "issue-order": "issue",
  "issue-reservation": "issue",
  "issue-execution": "issue",
  "return-order": "returnSection",
  "return-reservation": "returnSection",
  "supplier-return": "returnSection",
  "physical-inventory": "physical",
  "physical-documents": "physical",
  "physical-counts": "physical",
  reports: "reports",
  "material-master": "materials",
  "admin-masters": "admin",
  "admin-users": "admin",
  "admin-roles": "admin",
  "admin-permissions": "admin",
  "admin-settings": "admin",
  "admin-integration": "admin",
};

/** Warm the JS chunk for a workspace page key (safe to call repeatedly). */
export function preloadWorkspaceSection(pageKey) {
  const loaderKey = PAGE_TO_LOADER_KEY[pageKey];
  if (!loaderKey) return Promise.resolve();
  return preload(loaderKey);
}

/** After overview is up, quietly warm the most-used modules in idle time. */
export function warmCommonWorkspaceSections() {
  const common = ["inbound", "stock", "transfer", "goodsReceipts", "issue"];
  const run = () => {
    common.forEach((key) => {
      void preload(key);
    });
  };

  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 2500 });
    return;
  }
  window.setTimeout(run, 400);
}

export const workspaceSectionImports = {
  loadOverview: () => loaders.overview().then((m) => ({ default: m.WorkspaceOverviewSection })),
  loadGoodsReceipts: () =>
    loaders.goodsReceipts().then((m) => ({ default: m.GoodsReceiptListSection })),
  loadInbound: () => loaders.inbound().then((m) => ({ default: m.WorkspaceInboundSection })),
  loadStock: () => loaders.stock().then((m) => ({ default: m.WorkspaceStockSection })),
  loadTransfer: () => loaders.transfer().then((m) => ({ default: m.WorkspaceTransferSection })),
  loadOrders: () => loaders.orders().then((m) => ({ default: m.WarehouseOrderSection })),
  loadReservations: () =>
    loaders.reservations().then((m) => ({ default: m.WarehouseReservationSection })),
  loadIssue: () => loaders.issue().then((m) => ({ default: m.WorkspaceIssueDocumentsSection })),
  loadReturn: () => loaders.returnSection().then((m) => ({ default: m.WorkspaceReturnSection })),
  loadPhysical: () => loaders.physical().then((m) => ({ default: m.WorkspacePhysicalSection })),
  loadReports: () => loaders.reports().then((m) => ({ default: m.WarehouseReportsView })),
  loadMap: () => loaders.map().then((m) => ({ default: m.WarehouseMapView })),
  loadAdmin: () => loaders.admin().then((m) => ({ default: m.AdminPortalPage })),
  loadMaterials: () => loaders.materials().then((m) => ({ default: m.MaterialMasterSection })),
};
