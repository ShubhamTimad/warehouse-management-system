import { createFormOptionsLoader } from "@/features/goods-receipts/form-options-loader";
import {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AdminPage } from "@/components/layout/admin-page";
import { ListPageHeader } from "@/components/layout/list-page-ui";
import { WmsAppShellLayout } from "@/components/layout/wms-app-shell-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { Calendar, Clock } from "lucide-react";
import { WorkspaceSidebarNav } from "@/components/layout/workspace-sidebar-nav";
import { useAuth } from "@/context/auth-context";
import { ApiError, api } from "@/lib/api";
import { listWorkspaceDrafts } from "@/lib/workspace-drafts";
import {
  draftService,
  goodsReceiptService,
  GOODS_RECEIPT_LIST_PAGE_SIZE,
  inventoryService,
  transferService,
} from "@/services";
import {
  getUserRoleType,
  hasAnyPermission,
  hasPermission,
  WORKSPACE_MODULES,
} from "@/lib/permissions";
import {
  getVisibleAdminNavItems,
  adminTabForWorkspacePage,
  isWorkspaceAdminEmbedPage,
} from "@/lib/admin-nav";
import { AdminPageLoading } from "@/features/admin/components/admin-page-loading";
import { createEmptyWarehouseOrderForm } from "@/features/orders/order-types";
import { createEmptyWarehouseReservationForm } from "@/features/reservations/reservation-types";
import {
  createGoodsReceiptFormState,
  createGoodsReceiptLine,
  getTodayDateString,
} from "@/features/goods-receipts/goods-receipt-types";
import { EMPTY_MATERIAL_FORM } from "@/features/admin/types";
import {
  createMaterial,
  downloadMaterialExport,
  loadMaterialDetail,
  loadMaterialGoodsReceiptHistory,
  loadMaterialInventoryQuants,
  loadMaterialMovementHistory,
  loadMaterialStockSummary,
  loadMaterialsPage,
  MATERIAL_LIST_PAGE_SIZE,
  updateMaterial,
} from "@/features/materials/material-api";

import { buildBinStockSummaries, enrichBinStockLines } from "@/features/inventory/stock-utils";
import { countPutawayDocumentsByStatus } from "@/features/inbound/inbound-shared";
import {
  countBinTransferDocumentsByStatus,
  isWarehouseTransferDocument,
  transferMatchesActiveWarehouse,
} from "@/features/transfer/transfer-shared";

import { downloadXlsx } from "@/utils/excel-export";
import {
  formatQuantityWithUom,
  normalizeUomForForm,
  resolveGoodsReceiptLineUom,
} from "./workspace/workspace-shared";
import {
  isWorkspacePageKey,
  titleCaseWords,
  initialsFromName,
  firstDefinedText,
  downloadBlob,
  renderError,
  resolveAllowedWarehouseCodes,
  filterRowsByWarehouseScope,
} from "./workspace/workspace-helpers";
import {
  preloadWorkspaceSection,
  warmCommonWorkspaceSections,
  workspaceSectionImports,
} from "./workspace/workspace-section-loaders";

// Heavy feature sections load on demand so overview/login do not download the full workspace.
const WorkspaceOverviewSection = lazy(workspaceSectionImports.loadOverview);
const GoodsReceiptListSection = lazy(workspaceSectionImports.loadGoodsReceipts);
const WorkspaceInboundSection = lazy(workspaceSectionImports.loadInbound);
const WorkspaceStockSection = lazy(workspaceSectionImports.loadStock);
const WorkspaceTransferSection = lazy(workspaceSectionImports.loadTransfer);
const WarehouseOrderSection = lazy(workspaceSectionImports.loadOrders);
const WarehouseReservationSection = lazy(workspaceSectionImports.loadReservations);
const WorkspaceIssueDocumentsSection = lazy(workspaceSectionImports.loadIssue);
const WorkspaceReturnSection = lazy(workspaceSectionImports.loadReturn);
const WorkspacePhysicalSection = lazy(workspaceSectionImports.loadPhysical);
const WarehouseReportsView = lazy(workspaceSectionImports.loadReports);
const WarehouseMapView = lazy(workspaceSectionImports.loadMap);
const AdminPortalPage = lazy(workspaceSectionImports.loadAdmin);
const MaterialMasterSection = lazy(workspaceSectionImports.loadMaterials);

function WorkspaceSectionFallback({ page } = {}) {
  if (page && isWorkspaceAdminEmbedPage(page)) {
    return <AdminPageLoading />;
  }
  return <PageLoader className="min-h-[16rem]" />;
}

const WORKSPACE_PAGE_KEYS = [
  "overview",
  "goods-receipts",
  "quality-inspection",
  "label-print",
  "reprint",
  "putaway",
  "warehouse-map",
  "map",
  "stock-view",
  "empty-bins",
  "empty-bin",
  "bin-transfer",
  "storage-location-transfer",
  "warehouse-transfer",
  "transfer-order",
  "plant-transfer",
  "warehouse-orders",
  "warehouse-order",
  "warehouse-reservations",
  "warehouse-reservation",
  "issue-documents",
  "issue-order",
  "issue-reservation",
  "issue-execution",
  "return-reservation",
  "return-order",
  "supplier-return",
  "physical-inventory",
  "reports",
  "physical-documents",
  "physical-counts",
  "material-master",
  "admin-masters",
  "admin-users",
  "admin-roles",
  "admin-permissions",
  "admin-settings",
  "admin-integration",
];

const HIDDEN_WEB_UI_WORKSPACE_PAGES = [
  "physical-documents",
  "physical-counts",
];

const HIDDEN_ROUTABLE_WORKSPACE_PAGES = [
  "issue-documents",
  "issue-execution",
  "return-order",
  "return-reservation",
  ...HIDDEN_WEB_UI_WORKSPACE_PAGES,
];

const WORKSPACE_PAGE_META = {
  overview: {
    groupKey: "overview",
    title: "Operation Overview",
    description: "",
  },
  "goods-receipts": {
    groupKey: "masters",
    title: "Goods Receipt (GRN)",
    description: "",
  },
  "quality-inspection": {
    groupKey: "inbound",
    title: "Quality Inspection",
    description: "Inspect Received Lots, Accept or Reject Quantity, Then Continue to Label Print and Putaway.",
  },
  "label-print": {
    groupKey: "inbound",
    title: "Label Print",
    description:
      "Open the GR list, review the document lines, and then print warehouse labels.",
  },
  reprint: {
    groupKey: "inbound",
    title: "Label Reprint",
    description:
      "Open the printed label list, review one label, and then submit a controlled reprint request.",
  },
  putaway: {
    groupKey: "inbound",
    title: "Putaway",
    description:
      "Open the GR list, review the GR lines, and confirm bin allocation for the selected material line.",
  },
  "warehouse-map": {
    groupKey: "map",
    title: "Warehouse Map",
    description:
      "Interactive 2D warehouse floor map, rack elevations, and bin designer.",
  },
  map: {
    groupKey: "map",
    title: "Warehouse Map",
    description:
      "Interactive 2D warehouse floor map, rack elevations, and bin designer.",
  },
  "stock-view": {
    groupKey: "stock",
    title: "Bin Stock",
    description:
      "Review stock that becomes available in the bin after putaway confirmation.",
  },
  "empty-bins": {
    groupKey: "stock",
    title: "Empty Bin",
    description:
      "Inspect free warehouse bins and open capacity across the active plant and warehouse structure.",
  },
  "empty-bin": {
    groupKey: "stock",
    title: "Empty Bin",
    description:
      "Inspect free warehouse bins and open capacity across the active plant and warehouse structure.",
  },
  "bin-transfer": {
    groupKey: "transfer",
    title: "Bin-to-Bin Transfer",
    description:
      "Select or scan source bin, pick material and quantity, then select or scan destination bin.",
  },
  "plant-transfer": {
    groupKey: "transfer",
    title: "Plant-to-Plant Transfer",
    description:
      "Search stock by material, select destination plant bin, and move quantity across plants.",
  },
  "storage-location-transfer": {
    groupKey: "transfer",
    title: "SL-to-SL Transfer",
    description:
      "Select or scan source storage location and bin, choose material and quantity, then select or scan destination storage location and bin.",
  },
  "warehouse-transfer": {
    groupKey: "transfer",
    title: "WH-to-WH Transfer",
    description:
      "Create and track warehouse-to-warehouse transfer orders across plant storage networks.",
  },
  "transfer-order": {
    groupKey: "transfer",
    title: "Transfer Order",
    description:
      "Create and dispatch a warehouse-to-warehouse transfer order.",
  },
  "warehouse-orders": {
    groupKey: "orders",
    title: "Material Order",
    description:
      "Create orders, issue stock, and process returns from the order master.",
  },
  "warehouse-order": {
    groupKey: "orders",
    title: "Material Order",
    description:
      "Create orders, issue stock, and process returns from the order master.",
  },
  "warehouse-reservations": {
    groupKey: "reservations",
    title: "Material Reservation",
    description:
      "Create reservations, issue stock, and process returns from the reservation master.",
  },
  "warehouse-reservation": {
    groupKey: "reservations",
    title: "Material Reservation",
    description:
      "Create reservations, issue stock, and process returns from the reservation master.",
  },
  "issue-documents": {
    groupKey: "issue",
    title: "Issue Document",
    description:
      "Legacy issue document inquiry. Create issues from Warehouse Orders or Reservations instead.",
  },
  "issue-order": {
    groupKey: "issue",
    title: "Issue Against Order",
    description:
      "Open an ISSUE order, scan source bins, and confirm quantity until the order closes.",
  },
  "issue-reservation": {
    groupKey: "issue",
    title: "Issue Against Reservation",
    description:
      "Open an ISSUE reservation, scan source bins, and confirm quantity until it closes.",
  },
  "issue-execution": {
    groupKey: "issue",
    title: "Issue Execution",
    description:
      "Legacy pick task queue. Use Issue Against Order or Issue Against Reservation instead.",
  },
  "return-reservation": {
    groupKey: "return",
    title: "Return Against Reservation",
    description:
      "Open a RETURN reservation, scan return bins, and confirm quantity until returnable stock is cleared.",
  },
  "return-order": {
    groupKey: "return",
    title: "Return Against Order",
    description:
      "Open a RETURN order, scan return bins, and confirm quantity until returnable stock is cleared.",
  },
  "supplier-return": {
    groupKey: "return",
    title: "Supplier Return",
    description:
      "Review vendor return documents raised against received stock.",
  },
  "physical-inventory": {
    groupKey: "inventory",
    title: "Physical Inventory",
    description:
      "",
  },
  reports: {
    groupKey: "reports",
    title: "Report",
    description: "Goods Receipt, Issue Against Reservation, and Physical Inventory Report.",
  },
  "physical-documents": {
    groupKey: "physical",
    title: "Inventory Count Document",
    description:
      "Open inventory count sessions and review count readiness across warehouses.",
  },
  "physical-counts": {
    groupKey: "physical",
    title: "Count and Verify",
    description:
      "Count stock, review variances, and verify inventory count items from the desktop drawer.",
  },
  "material-master": {
    groupKey: "masters",
    title: "Material Master",
    description: "",
  },
  "admin-masters": {
    groupKey: "masters",
    title: "Master",
    description:
      "Configure plants, warehouses, storage locations, and bins.",
  },
  "admin-users": {
    groupKey: "masters",
    title: "User",
    description:
      "Create and manage warehouse user accounts and role assignments.",
  },
  "admin-roles": {
    groupKey: "masters",
    title: "Role",
    description: "Define Role and Assign Permission for Workspace Access.",
  },
  "admin-permissions": {
    groupKey: "masters",
    title: "Permission",
    description: "Review the Permission Catalog and Sync Module Permission.",
  },
  "admin-settings": {
    groupKey: "masters",
    title: "Setting",
    description:
      "Manage authentication, password policy, session, and warehouse code settings.",
  },
  "admin-integration": {
    groupKey: "masters",
    title: "System Integration",
    description:
      "Configure API endpoints, credentials, and inspect inbound and outbound integration traffic.",
  },
};

const BACKEND_DRAFT_TYPE_META = {
  PUTAWAY: {
    transactionType: "Put Away",
    routePage: "putaway",
  },
  BIN_TRANSFER: {
    transactionType: "Bin-to-Bin Transfer",
    routePage: "bin-transfer",
  },
  BIN_TO_BIN_TRANSFER: {
    transactionType: "Bin-to-Bin Transfer",
    routePage: "bin-transfer",
  },
  STORAGE_LOCATION_TRANSFER: {
    transactionType: "Bin-to-Bin Transfer",
    routePage: "bin-transfer",
  },
};

function prettifyDraftStatus(value, fallback = "Draft") {
  const normalized = String(value ?? "").trim();
  if (!normalized) return fallback;
  return normalized
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function buildWorkspaceDraftKey(draft) {
  return [
    draft.routePage ?? "",
    draft.transactionType ?? "",
    draft.referenceNumber ?? "",
  ].join("::");
}

function normalizeBackendDraft(draft) {
  const meta = BACKEND_DRAFT_TYPE_META[draft.transaction_type] ?? {
    transactionType: prettifyDraftStatus(draft.transaction_type, "Draft"),
    routePage: "draft-transactions",
  };

  return {
    id: String(draft.id),
    transactionType: meta.transactionType,
    referenceNumber:
      draft.gr_number ??
      draft.source_storage_location_code ??
      draft.source_bin_code ??
      draft.material_code ??
      String(draft.id),
    material: draft.material_code ?? "—",
    currentStep: prettifyDraftStatus(draft.current_step, "Draft"),
    status: prettifyDraftStatus(draft.status, "Draft"),
    updatedAt: draft.updated_at,
    routePage: meta.routePage,
  };
}

export function WarehouseWorkspacePage() {
  const auth = useAuth();
  const userMenuRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = auth.permissions;
  const userRoleType = useMemo(() => getUserRoleType(auth.user), [auth.user]);
  const isSuperAdmin = userRoleType === "SUPERADMIN";
  const isAdminOnly = userRoleType === "ADMIN";
  const isWarehouseUser = userRoleType === "WAREHOUSE_MANAGER";
  const isSuperuser = isSuperAdmin;
  const isAdminUser = Boolean(isSuperAdmin || isAdminOnly);
  const [flash, setFlash] = useState(null);
  const [loading, setLoading] = useState(false);
  const [overviewReady, setOverviewReady] = useState(false);
  const overviewLoadSeq = useRef(0);
  const overviewScope = useRef(null);
  const overviewContext = useRef({ page: "", warehouseCode: "" });
  const goodsReceiptsLoadSeq = useRef(0);
  const [working, setWorking] = useState(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileShell, setIsMobileShell] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Goods Receipt State
  const [goodsReceipts, setGoodsReceipts] = useState([]);
  const [goodsReceiptsLoading, setGoodsReceiptsLoading] = useState(false);
  const [goodsReceiptsPage, setGoodsReceiptsPage] = useState(1);
  const [goodsReceiptsTotal, setGoodsReceiptsTotal] = useState(0);
  const goodsReceiptsPageSize = GOODS_RECEIPT_LIST_PAGE_SIZE;
  const [selectedGoodsReceipt, setSelectedGoodsReceipt] = useState(null);
  const [goodsReceiptItems, setGoodsReceiptItems] = useState([]);
  const [selectedGoodsReceiptItem, setSelectedGoodsReceiptItem] = useState(null);
  const [goodsReceiptImportFile, setGoodsReceiptImportFile] = useState(null);
  const [goodsReceiptImportResult, setGoodsReceiptImportResult] = useState(null);
  const [goodsReceiptImportInputKey, setGoodsReceiptImportInputKey] = useState(0);
  const [goodsReceiptFormMode, setGoodsReceiptFormMode] = useState(null);
  const [goodsReceiptView, setGoodsReceiptView] = useState("list");
  const [goodsReceiptDetailLoading, setGoodsReceiptDetailLoading] = useState(false);
  const [editingGoodsReceiptId, setEditingGoodsReceiptId] = useState(null);
  const [goodsReceiptFormOptions, setGoodsReceiptFormOptions] = useState(null);
  const [goodsReceiptOptionsLoading, setGoodsReceiptOptionsLoading] = useState(false);
  const goodsReceiptOptionsLoader = useRef(null);
  if (!goodsReceiptOptionsLoader.current) {
    goodsReceiptOptionsLoader.current = createFormOptionsLoader(() =>
      api.get("/warehouse/goods-receipts/form-options", { auth: true, dedupe: true }),
    );
  }
  const [goodsReceiptForm, setGoodsReceiptForm] = useState(() =>
    createGoodsReceiptFormState(),
  );

  // Sidebar badge states
  const [emptyBins, setEmptyBins] = useState([]);
  const [inventoryQuants, setInventoryQuants] = useState([]);
  const [labels, setLabels] = useState([]);
  const [pendingPrintItems, setPendingPrintItems] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [putawayDashboardTasks, setPutawayDashboardTasks] = useState([]);
  const [binTransferDocuments, setBinTransferDocuments] = useState([]);
  const [slTransferDocuments, setSlTransferDocuments] = useState([]);
  const [whTransferDocuments, setWhTransferDocuments] = useState([]);
  const [plantTransferDocuments, setPlantTransferDocuments] = useState([]);
  const [issueOrders, setIssueOrders] = useState([]);
  const [issueReservations, setIssueReservations] = useState([]);
  const [returnOrders, setReturnOrders] = useState([]);
  const [returnReservations, setReturnReservations] = useState([]);
  const [supplierReturns, setSupplierReturns] = useState([]);
  const [navResetKey, setNavResetKey] = useState(0);

  // Materials State
  const parseMaterialTabParam = useCallback((tab) => {
    const raw = String(tab || "ALL").trim().toUpperCase();
    if (raw === "OUT" || raw === "OUT_OF_STOCK" || raw.includes("OUT")) return "OUT";
    if (raw === "LOW" || raw === "LOW_STOCK" || raw.includes("LOW")) return "LOW";
    if (raw === "SUFFICIENT" || raw === "SUFFICIENT_STOCK" || raw.includes("SUFFICIENT")) return "SUFFICIENT";
    return "ALL";
  }, []);

  const [materials, setMaterials] = useState([]);
  const [materialMasterItems, setMaterialMasterItems] = useState([]);
  const [materialMasterSummary, setMaterialMasterSummary] = useState(null);
  const [materialMasterLoading, setMaterialMasterLoading] = useState(false);
  const [materialMasterPage, setMaterialMasterPage] = useState(1);
  const [materialMasterTotal, setMaterialMasterTotal] = useState(0);
  const materialMasterPageSize = MATERIAL_LIST_PAGE_SIZE;
  const [materialMasterFilter, setMaterialMasterFilter] = useState(() => ({
    stockStatus: parseMaterialTabParam(searchParams.get("tab")),
    search: "",
  }));
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [selectedMaterialQuants, setSelectedMaterialQuants] = useState([]);
  const [selectedMaterialGoodsReceipts, setSelectedMaterialGoodsReceipts] = useState([]);
  const [selectedMaterialMovementHistory, setSelectedMaterialMovementHistory] = useState(null);

  const inventoryByMaterialCode = useMemo(() => {
    const map = new Map();
    inventoryQuants.forEach((quant) => {
      if (!quant.material_code) return;
      const current = map.get(quant.material_code) ?? 0;
      map.set(quant.material_code, current + (Number(quant.available_qty) || 0));
    });
    return map;
  }, [inventoryQuants]);
  const [materialDetailLoading, setMaterialDetailLoading] = useState(false);
  const [materialGoodsReceiptsLoading, setMaterialGoodsReceiptsLoading] = useState(false);
  const [materialMovementHistoryLoading, setMaterialMovementHistoryLoading] = useState(false);
  const [materialForm, setMaterialForm] = useState(EMPTY_MATERIAL_FORM);
  const [materialMasterView, setMaterialMasterView] = useState("list");
  const [materialMasterResetKey, setMaterialMasterResetKey] = useState(0);
  const [adminEmbedResetSignal, setAdminEmbedResetSignal] = useState(0);

  // Orders / Reservations State
  const [warehouseOrders, setWarehouseOrders] = useState([]);
  const [warehouseOrdersLoading, setWarehouseOrdersLoading] = useState(false);
  const [selectedWarehouseOrder, setSelectedWarehouseOrder] = useState(null);
  const [warehouseOrderFormOptions, setWarehouseOrderFormOptions] = useState(null);
  const [warehouseOrderForm, setWarehouseOrderForm] = useState(createEmptyWarehouseOrderForm());
  const [warehouseOrderDetailLoading, setWarehouseOrderDetailLoading] = useState(false);
  const [warehouseOrderView, setWarehouseOrderView] = useState("list");
  const [warehouseOrderDetailTitle, setWarehouseOrderDetailTitle] = useState(null);

  const [warehouseReservations, setWarehouseReservations] = useState([]);
  const [warehouseReservationsLoading, setWarehouseReservationsLoading] = useState(false);
  const [selectedWarehouseReservation, setSelectedWarehouseReservation] = useState(null);
  const [warehouseReservationFormOptions, setWarehouseReservationFormOptions] = useState(null);
  const [warehouseReservationForm, setWarehouseReservationForm] = useState(createEmptyWarehouseReservationForm());
  const [warehouseReservationDetailLoading, setWarehouseReservationDetailLoading] = useState(false);
  const [warehouseReservationView, setWarehouseReservationView] = useState("list");
  const [warehouseReservationDetailTitle, setWarehouseReservationDetailTitle] = useState(null);

  // View titles
  const [stockSectionView, setStockSectionView] = useState("list");
  const [selectedStockBinCode, setSelectedStockBinCode] = useState(null);
  const [inboundSectionView, setInboundSectionView] = useState("list");
  const [inboundDetailTitle, setInboundDetailTitle] = useState(null);
  const [transferSectionView, setTransferSectionView] = useState("list");
  const [transferDetailTitle, setTransferDetailTitle] = useState(null);
  const [workspaceDrafts, setWorkspaceDrafts] = useState([]);
  const [issueOrderView, setIssueOrderView] = useState("list");
  const [issueOrderDetailTitle, setIssueOrderDetailTitle] = useState(null);
  const [issueReservationView, setIssueReservationView] = useState("list");
  const [issueReservationDetailTitle, setIssueReservationDetailTitle] = useState(null);
  const [returnOrderView, setReturnOrderView] = useState("list");
  const [returnOrderDetailTitle, setReturnOrderDetailTitle] = useState(null);
  const [returnReservationView, setReturnReservationView] = useState("list");
  const [returnReservationDetailTitle, setReturnReservationDetailTitle] = useState(null);
  const [supplierReturnView, setSupplierReturnView] = useState("list");
  const [supplierReturnDetailTitle, setSupplierReturnDetailTitle] = useState(null);

  // Permissions mapping
  const canViewLabels = isSuperuser || hasPermission(permissions, "warehouse_ops.labels.view");
  const canPrintLabels = isSuperuser || hasPermission(permissions, "warehouse_ops.labels.print");
  const canViewTasks = isSuperuser || hasPermission(permissions, "warehouse_ops.tasks.view");
  const canConfirmTasks = isSuperuser || hasPermission(permissions, "warehouse_ops.tasks.confirm");
  const canViewInventory = isSuperuser || hasPermission(permissions, "warehouse_ops.inventory.view");
  const canViewPhysicalInventory =
    isSuperuser ||
    hasPermission(permissions, "warehouse_ops.physical_inventory.view") ||
    hasPermission(permissions, "warehouse_ops.physical_inventory.count") ||
    hasPermission(permissions, "warehouse_ops.physical_inventory.verify");
  const canViewReports = isSuperuser || canViewLabels || canViewTasks || canViewPhysicalInventory;
  const canViewMaterials = isSuperuser || hasPermission(permissions, "warehouse_ops.materials.view");
  const canCreateMaterials = isSuperuser || hasPermission(permissions, "warehouse_ops.materials.create");

  const availableModules = useMemo(
    () =>
      WORKSPACE_MODULES.filter((module) =>
        isSuperuser ||
        hasAnyPermission(
          permissions,
          module.permissions.length ? module.permissions : ["warehouse_ops.tasks.view"],
        ),
      ),
    [permissions, isSuperuser],
  );

  const overviewEnrichedLines = useMemo(
    () => enrichBinStockLines(inventoryQuants, labels, tasks, goodsReceipts),
    [inventoryQuants, labels, tasks, goodsReceipts],
  );

  const overviewOccupiedBinSummaries = useMemo(
    () => buildBinStockSummaries(overviewEnrichedLines),
    [overviewEnrichedLines],
  );

  // Load Sidebar Badge Counts & Goods Receipts
  async function fetchGoodsReceiptFormOptions() {
    const loader = goodsReceiptOptionsLoader.current;
    if (!loader.isFresh()) setGoodsReceiptOptionsLoading(true);
    try {
      const options = await loader.load();
      setGoodsReceiptFormOptions(options);
      return options;
    } catch (error) {
      toast.error(renderError(error, "Unable to load suppliers and materials. Close and reopen the Goods Receipt form to retry."));
      return null;
    } finally {
      setGoodsReceiptOptionsLoading(false);
    }
  }

  function asList(value) {
    if (Array.isArray(value)) return value;
    if (Array.isArray(value?.items)) return value.items;
    return [];
  }

  const [overviewSummary, setOverviewSummary] = useState(null);
  const [overviewError, setOverviewError] = useState("");
  const [warehouseCatalogReady, setWarehouseCatalogReady] = useState(false);
  async function prefetchOverview(warehouseCode) {
    const wh = String(warehouseCode || "").trim().toUpperCase();
    // An action finishing after navigation must use the current page and must
    // not replace a new warehouse's counts with its old warehouse's response.
    if (wh !== overviewContext.current.warehouseCode) return;
    const includeCharts = overviewContext.current.page === "overview";
    const seq = ++overviewLoadSeq.current;
    setOverviewError("");
    try {
      const query = new URLSearchParams();
      if (wh) query.set("warehouse_code", wh);
      query.set("include_charts", String(includeCharts));
      const summary = await api.get(`/dashboard/overview?${query}`, { auth: true, dedupe: true });
      if (seq !== overviewLoadSeq.current) return;
      setOverviewSummary(summary);
    } catch (e) {
      if (seq === overviewLoadSeq.current) setOverviewError(renderError(e, "Unable to load dashboard"));
    } finally {
      if (seq === overviewLoadSeq.current) setOverviewReady(true);
    }
  }

  // Shared header needs only warehouse/plant choices, not all receipt form masters.
  useEffect(() => {
    let alive = true;
    api.get("/dashboard/catalog", { auth: true, dedupe: true }).then(catalog => {
      if (alive) setGoodsReceiptFormOptions(current => ({ ...current, ...catalog }));
    }).catch(e => console.error("Unable to load warehouse choices", e))
      .finally(() => { if (alive) setWarehouseCatalogReady(true); });
    return () => { alive = false; };
  }, []);

  async function loadWarehouseDashboardInventory(warehouseCode) {
    const wh = String(warehouseCode || "").trim().toUpperCase();
    try {
      const [quantsRes, emptyBinsRes] = await Promise.all([
        inventoryService.getInventoryQuants({
          limit: 2000,
          only_positive: false,
          ...(wh ? { warehouse_code: wh } : {}),
        }),
        inventoryService.getEmptyBins({
          limit: 2000,
          ...(wh ? { warehouse_code: wh } : {}),
        }),
      ]);
      const quants = Array.isArray(quantsRes?.items)
        ? quantsRes.items
        : Array.isArray(quantsRes)
          ? quantsRes
          : [];
      const bins = Array.isArray(emptyBinsRes) ? emptyBinsRes : [];
      setInventoryQuants(quants);
      setEmptyBins(bins);
    } catch (e) {
      console.error("Warehouse-scoped inventory hydration error", e);
    }
  }

  const workspaceDraftUserId = auth.user?.id ?? auth.user?.username ?? auth.user?.email ?? "anonymous";

  async function refreshWorkspaceDrafts() {
    const localDrafts = listWorkspaceDrafts(workspaceDraftUserId);

    try {
      const backendRows = await draftService.getDrafts();
      const normalizedBackendDrafts = backendRows.map(normalizeBackendDraft);
      const existingKeys = new Set(normalizedBackendDrafts.map(buildWorkspaceDraftKey));
      const mergedDrafts = [
        ...normalizedBackendDrafts,
        ...localDrafts.filter((draft) => !existingKeys.has(buildWorkspaceDraftKey(draft))),
      ].sort(
        (left, right) =>
          new Date(right.updatedAt ?? 0).getTime() - new Date(left.updatedAt ?? 0).getTime(),
      );

      setWorkspaceDrafts(mergedDrafts);
    } catch (caught) {
      console.error("Failed to load backend drafts", caught);
      setWorkspaceDrafts(localDrafts);
    }
  }

  useEffect(() => {
    void refreshWorkspaceDrafts();
  }, [workspaceDraftUserId]);

  function handleNavigateToBinStock(binCode) {
    if (!binCode) return;
    const cleanBin = String(binCode).trim().toUpperCase();
    setSearchParams({ page: "stock-view", bin: cleanBin });
  }

  // Sync menu navigation & page queries
  const pageParam = searchParams.get("page");
  const defaultPage = isAdminOnly ? "admin-masters" : "overview";
  const requestedPage = isWorkspacePageKey(pageParam) ? pageParam : defaultPage;
  const visiblePageKeys = WORKSPACE_PAGE_KEYS;
  let activePage = visiblePageKeys.includes(requestedPage) ? requestedPage : defaultPage;

  if (isAdminOnly && !isWorkspaceAdminEmbedPage(activePage)) {
    activePage = "admin-masters";
  }

  if (!isAdminUser && isWorkspaceAdminEmbedPage(activePage)) {
    activePage = "overview";
  }

  const activePageMeta = WORKSPACE_PAGE_META[activePage] ?? WORKSPACE_PAGE_META[defaultPage];
  const activeTab = activePageMeta?.groupKey ?? (isAdminOnly ? "masters" : "overview");
  const embeddedAdminTab = adminTabForWorkspacePage(activePage);

  const workspaceUserName = auth.user?.full_name ?? "Warehouse user";
  const workspaceUserRole = auth.user?.role ?? "Warehouse operator";
  const workspaceOrgUnit = auth.user?.org_unit ?? "TAKEDA";
  const workspacePlantName = titleCaseWords(workspaceOrgUnit);

  const [activeWarehouseCode, setActiveWarehouseCode] = useState(
    () => localStorage.getItem("wms_active_warehouse") || auth.user?.warehouse_code || auth.user?.warehouses?.[0]?.warehouse_code || ""
  );
  overviewContext.current = { page: activePage, warehouseCode: String(activeWarehouseCode || "").trim().toUpperCase() };

  function resolveGoodsReceiptWarehouseId(warehouseCode, warehouses = assignedWarehouses) {
    const whCode = String(warehouseCode || "").trim().toUpperCase();
    if (!whCode) return undefined;
    const fromAssigned = (warehouses || []).find(
      (warehouse) =>
        String(warehouse.warehouse_code || warehouse.code || "")
          .trim()
          .toUpperCase() === whCode,
    );
    if (fromAssigned?.id) return fromAssigned.id;
    const fromProfile = (auth.user?.warehouses || []).find(
      (warehouse) =>
        String(warehouse.warehouse_code || "")
          .trim()
          .toUpperCase() === whCode,
    );
    return fromProfile?.id || undefined;
  }

  async function loadGoodsReceiptsPage(page = 1, warehouseCode = activeWarehouseCode) {
    const nextPage = Math.max(1, Number(page) || 1);
    const whCode = String(warehouseCode || "").trim().toUpperCase();
    const warehouseId = resolveGoodsReceiptWarehouseId(whCode);

    // Never fetch an unscoped page while an active warehouse is selected but its
    // id is still unknown — that returns mixed WH rows and the UI filter looks like "only 2 GRs".
    if (whCode && !warehouseId) {
      if (!warehouseCatalogReady) {
        setGoodsReceiptsLoading(true);
        return false;
      }
      // Catalog is ready but this WH code has no id (stale localStorage). Avoid mixed fetch.
      goodsReceiptsLoadSeq.current += 1;
      setGoodsReceipts([]);
      setGoodsReceiptsTotal(0);
      setGoodsReceiptsPage(1);
      setGoodsReceiptsLoading(false);
      return false;
    }

    const seq = ++goodsReceiptsLoadSeq.current;
    setGoodsReceiptsLoading(true);
    setGoodsReceiptsPage(nextPage);
    try {
      const result = await goodsReceiptService.getGoodsReceiptsPage({
        page: nextPage,
        pageSize: goodsReceiptsPageSize,
        warehouseId,
      });
      if (seq !== goodsReceiptsLoadSeq.current) return true;
      setGoodsReceipts(asList(result.items));
      setGoodsReceiptsTotal(
        Number.isFinite(result.total) ? result.total : asList(result.items).length,
      );
      return true;
    } finally {
      if (seq === goodsReceiptsLoadSeq.current) setGoodsReceiptsLoading(false);
    }
  }

  async function loadInitialData() {
    if (activePage === "overview") return prefetchOverview(activeWarehouseCode);
    // goods-receipts has its own effect (waits for warehouse catalog / id).
    if (activePage === "goods-receipts") return;
    if (["warehouse-orders", "warehouse-order"].includes(activePage)) {
      setWarehouseOrdersLoading(true);
      try {
        setWarehouseOrders(asList(await api.get("/warehouse/orders?limit=50", { auth: true })));
      } finally {
        setWarehouseOrdersLoading(false);
      }
    } else if (["warehouse-reservations", "warehouse-reservation"].includes(activePage)) {
      setWarehouseReservationsLoading(true);
      try {
        setWarehouseReservations(asList(await api.get("/warehouse/reservations?limit=200", { auth: true })));
      } finally {
        setWarehouseReservationsLoading(false);
      }
    }
  }

  useEffect(() => () => {
    overviewLoadSeq.current += 1;
    goodsReceiptsLoadSeq.current += 1;
  }, []);

  useEffect(() => {
    if (activePage === "goods-receipts" || activePage === "overview") return;
    void loadInitialData().catch(e => console.error("Page data load failed", e));
  }, [activePage, activeWarehouseCode, warehouseCatalogReady]);

  const dashboardWarehouseScope = useMemo(
    () =>
      resolveAllowedWarehouseCodes({
        activeWarehouseCode,
        user: auth.user,
      }),
    [activeWarehouseCode, auth.user],
  );

  const scopedEmptyBins = useMemo(
    () =>
      filterRowsByWarehouseScope(
        emptyBins,
        dashboardWarehouseScope,
        (bin) => bin.warehouse_code,
      ),
    [dashboardWarehouseScope, emptyBins],
  );

  const scopedInventoryQuants = useMemo(
    () =>
      filterRowsByWarehouseScope(
        inventoryQuants,
        dashboardWarehouseScope,
        (quant) => quant.warehouse_code,
      ),
    [dashboardWarehouseScope, inventoryQuants],
  );

  const inventoryByMaterialCodeForActiveWh = useMemo(() => {
    const map = new Map();
    scopedInventoryQuants.forEach((quant) => {
      if (!quant.material_code) return;
      const current = map.get(quant.material_code) ?? 0;
      map.set(quant.material_code, current + (Number(quant.available_qty) || 0));
    });
    return map;
  }, [scopedInventoryQuants]);

  const scopedOccupiedBinSummaries = useMemo(
    () =>
      filterRowsByWarehouseScope(
        overviewOccupiedBinSummaries,
        dashboardWarehouseScope,
        (summary) => summary.warehouseCode ?? summary.warehouse_code,
      ),
    [dashboardWarehouseScope, overviewOccupiedBinSummaries],
  );

  const scopedGoodsReceipts = useMemo(
    () =>
      filterRowsByWarehouseScope(
        goodsReceipts,
        dashboardWarehouseScope,
        (doc) => doc.warehouse_code,
      ),
    [dashboardWarehouseScope, goodsReceipts],
  );

  const scopedTasks = useMemo(
    () =>
      filterRowsByWarehouseScope(
        tasks,
        dashboardWarehouseScope,
        (task) => task.warehouse_code,
      ),
    [dashboardWarehouseScope, tasks],
  );

  const scopedWarehouseOrders = useMemo(
    () =>
      filterRowsByWarehouseScope(
        warehouseOrders,
        dashboardWarehouseScope,
        (order) => order.warehouse_code,
      ),
    [dashboardWarehouseScope, warehouseOrders],
  );

  const scopedWarehouseReservations = useMemo(
    () =>
      filterRowsByWarehouseScope(
        warehouseReservations,
        dashboardWarehouseScope,
        (reservation) => reservation.warehouse_code,
      ),
    [dashboardWarehouseScope, warehouseReservations],
  );

  const scopedIssueOrders = useMemo(
    () =>
      filterRowsByWarehouseScope(
        issueOrders,
        dashboardWarehouseScope,
        (order) => order.warehouse_code,
      ),
    [dashboardWarehouseScope, issueOrders],
  );

  const scopedIssueReservations = useMemo(
    () =>
      filterRowsByWarehouseScope(
        issueReservations,
        dashboardWarehouseScope,
        (reservation) => reservation.warehouse_code,
      ),
    [dashboardWarehouseScope, issueReservations],
  );

  const scopedReturnReservations = useMemo(
    () =>
      filterRowsByWarehouseScope(
        returnReservations,
        dashboardWarehouseScope,
        (reservation) => reservation.warehouse_code,
      ),
    [dashboardWarehouseScope, returnReservations],
  );

  const scopedPutawayDashboardTasks = useMemo(
    () =>
      filterRowsByWarehouseScope(
        putawayDashboardTasks,
        dashboardWarehouseScope,
        (task) => task.warehouse_code,
      ),
    [dashboardWarehouseScope, putawayDashboardTasks],
  );

  const putawayProgressStats = useMemo(
    () => countPutawayDocumentsByStatus(scopedPutawayDashboardTasks),
    [scopedPutawayDashboardTasks],
  );

  const openPutawayTasksCount = putawayProgressStats.open + putawayProgressStats.inProgress;

  const scopedBinTransferDocuments = useMemo(
    () =>
      filterRowsByWarehouseScope(
        binTransferDocuments,
        dashboardWarehouseScope,
        (doc) => doc.warehouse_code,
      ),
    [binTransferDocuments, dashboardWarehouseScope],
  );

  const binTransferProgressStats = useMemo(
    () => countBinTransferDocumentsByStatus(scopedBinTransferDocuments),
    [scopedBinTransferDocuments],
  );

  const scopedSlTransferDocuments = useMemo(
    () =>
      slTransferDocuments.filter((doc) =>
        transferMatchesActiveWarehouse(doc, activeWarehouseCode),
      ),
    [activeWarehouseCode, slTransferDocuments],
  );

  const slTransferProgressStats = useMemo(
    () => countBinTransferDocumentsByStatus(scopedSlTransferDocuments),
    [scopedSlTransferDocuments],
  );

  const scopedWhTransferDocuments = useMemo(
    () =>
      whTransferDocuments.filter((doc) =>
        transferMatchesActiveWarehouse(doc, activeWarehouseCode),
      ),
    [activeWarehouseCode, whTransferDocuments],
  );

  const scopedPlantTransferDocuments = useMemo(
    () =>
      plantTransferDocuments.filter((doc) => {
        const active = String(activeWarehouseCode || "").trim().toUpperCase();
        if (!active) return true;
        const srcWh = String(doc?.warehouse_code || "").trim().toUpperCase();
        const destWh = String(doc?.meta_json?.destination_warehouse_code || "").trim().toUpperCase();
        if (!srcWh && !destWh) return true;
        return srcWh === active || destWh === active;
      }),
    [activeWarehouseCode, plantTransferDocuments],
  );

  const whTransferProgressStats = useMemo(
    () =>
      countBinTransferDocumentsByStatus(
        whTransferDocuments.filter((doc) =>
          transferMatchesActiveWarehouse(doc, activeWarehouseCode),
        ),
      ),
    [activeWarehouseCode, whTransferDocuments],
  );

  const scopedPendingPrintItems = useMemo(
    () =>
      filterRowsByWarehouseScope(
        pendingPrintItems,
        dashboardWarehouseScope,
        (item) => item.warehouse_code,
      ),
    [dashboardWarehouseScope, pendingPrintItems],
  );

  const scopedPendingPrintCount = scopedPendingPrintItems.length;

  const assignedWarehouses = useMemo(() => {
    const catalog = goodsReceiptFormOptions?.warehouses ?? [];
    const profile = auth.user;
    if (!profile) return catalog;

    let list = catalog;

    if (profile.plant_scope_all === false && Array.isArray(profile.plants) && profile.plants.length) {
      const plantIds = new Set(profile.plants.map((plant) => plant.id));
      const plantCodes = new Set(
        profile.plants.map((plant) => String(plant.code || "").trim().toUpperCase()),
      );
      list = list.filter((warehouse) => {
        if (plantIds.has(warehouse.plant_id)) return true;
        const code = String(warehouse.plant_code || "").trim().toUpperCase();
        return code && plantCodes.has(code);
      });
    }

    if (
      profile.warehouse_scope_all === false &&
      Array.isArray(profile.warehouses) &&
      profile.warehouses.length
    ) {
      const scopedCodes = new Set(
        profile.warehouses.map((warehouse) =>
          String(warehouse.warehouse_code || "").trim().toUpperCase(),
        ),
      );
      const scopedFromProfile = profile.warehouses.map((warehouse) => ({
        id: warehouse.id,
        warehouse_code: warehouse.warehouse_code,
        warehouse_name: warehouse.warehouse_name,
        plant_id: warehouse.plant_id,
        plant_code: warehouse.plant_code,
        code: warehouse.warehouse_code,
        is_quality_inspection_enabled: warehouse.is_quality_inspection_enabled,
        is_rfid_enabled: warehouse.is_rfid_enabled,
      }));

      const fromCatalog = list.filter((warehouse) =>
        scopedCodes.has(
          String(warehouse.warehouse_code || warehouse.code || "")
            .trim()
            .toUpperCase(),
        ),
      );

      // Prefer catalog rows (richer labels); fall back to /me scope if catalog not loaded yet.
      return fromCatalog.length ? fromCatalog : scopedFromProfile;
    }

    return list;
  }, [auth.user, goodsReceiptFormOptions?.warehouses]);

  // With no saved selection, let the existing catalog effect choose a warehouse
  // before requesting an all-warehouse summary/queue that would be discarded.
  const warehouseScopeReady = Boolean(activeWarehouseCode) ||
    (warehouseCatalogReady && !assignedWarehouses.length);

  // GR list: wait for catalog (so warehouse_id can be resolved) and drop stale responses.
  useEffect(() => {
    if (activePage !== "goods-receipts") return;
    if (!warehouseCatalogReady) {
      setGoodsReceiptsLoading(true);
      return;
    }
    void loadGoodsReceiptsPage(1, activeWarehouseCode).catch((error) =>
      console.error("Goods receipt list load failed", error),
    );
  }, [activePage, activeWarehouseCode, warehouseCatalogReady, assignedWarehouses]);

  useEffect(() => {
    if (!warehouseScopeReady) return;
    const scopeChanged = overviewScope.current !== activeWarehouseCode;
    overviewScope.current = activeWarehouseCode;
    if (scopeChanged) {
      overviewLoadSeq.current += 1;
      setOverviewSummary(null);
      setOverviewReady(false);
    }
    if (!isAdminOnly && (scopeChanged || activePage === "overview" || !overviewSummary)) {
      void prefetchOverview(activeWarehouseCode);
    }
  }, [activePage, activeWarehouseCode, isAdminOnly, warehouseScopeReady]);

  const isQiEnabledForActiveWarehouse = useMemo(() => {
    const active = String(
      activeWarehouseCode || auth.user?.warehouse_code || "",
    )
      .trim()
      .toUpperCase();
    if (!active) return false;
    const found = (assignedWarehouses || []).find(
      (w) =>
        String(w.warehouse_code || w.code || "")
          .trim()
          .toUpperCase() === active,
    );
    if (found && found.is_quality_inspection_enabled !== undefined) {
      return Boolean(found.is_quality_inspection_enabled);
    }
    const fromOptions = (goodsReceiptFormOptions?.warehouses || []).find(
      (w) => String(w.warehouse_code || "").trim().toUpperCase() === active,
    );
    return Boolean(fromOptions?.is_quality_inspection_enabled);
  }, [
    activeWarehouseCode,
    auth.user?.warehouse_code,
    assignedWarehouses,
    goodsReceiptFormOptions?.warehouses,
  ]);

  const isRfidEnabledForActiveWarehouse = useMemo(() => {
    const active = String(
      activeWarehouseCode || auth.user?.warehouse_code || "",
    )
      .trim()
      .toUpperCase();
    if (!active) return false;
    const found = (assignedWarehouses || []).find(
      (w) =>
        String(w.warehouse_code || w.code || "")
          .trim()
          .toUpperCase() === active,
    );
    if (found && found.is_rfid_enabled !== undefined) {
      return Boolean(found.is_rfid_enabled);
    }
    const fromOptions = (goodsReceiptFormOptions?.warehouses || []).find(
      (w) => String(w.warehouse_code || "").trim().toUpperCase() === active,
    );
    return Boolean(fromOptions?.is_rfid_enabled);
  }, [
    activeWarehouseCode,
    auth.user?.warehouse_code,
    assignedWarehouses,
    goodsReceiptFormOptions?.warehouses,
  ]);

  // If active page is quality inspection but QI is disabled for the current active warehouse, redirect
  useEffect(() => {
    if (activePage === "quality-inspection" && !isSuperAdmin && !isQiEnabledForActiveWarehouse) {
      openWorkspacePage("goods-receipts");
    }
  }, [activePage, isSuperAdmin, isQiEnabledForActiveWarehouse]);

  const assignedPlants = useMemo(() => {
    const catalog = goodsReceiptFormOptions?.plants ?? [];
    const profile = auth.user;
    if (!profile) return catalog;
    if (profile.plant_scope_all === false && Array.isArray(profile.plants) && profile.plants.length) {
      const plantIds = new Set(profile.plants.map((plant) => plant.id));
      const plantCodes = new Set(
        profile.plants.map((plant) => String(plant.code || "").trim().toUpperCase()),
      );
      const fromCatalog = catalog.filter((plant) => {
        if (plantIds.has(plant.id)) return true;
        const code = String(plant.code || "").trim().toUpperCase();
        return code && plantCodes.has(code);
      });
      return fromCatalog.length
        ? fromCatalog
        : profile.plants.map((plant) => ({
          id: plant.id,
          code: plant.code,
          name: plant.name,
        }));
    }
    return catalog;
  }, [auth.user, goodsReceiptFormOptions?.plants]);

  useEffect(() => {
    if (!assignedWarehouses.length) return;

    const codes = assignedWarehouses.map((warehouse) =>
      String(warehouse.warehouse_code || warehouse.code || "")
        .trim()
        .toUpperCase(),
    );
    const current = String(activeWarehouseCode || "").trim().toUpperCase();
    if (current && codes.includes(current)) return;

    const nextCode =
      assignedWarehouses[0].warehouse_code || assignedWarehouses[0].code || "";
    if (!nextCode) return;
    setActiveWarehouseCode(nextCode);
    localStorage.setItem("wms_active_warehouse", nextCode);
  }, [assignedWarehouses, activeWarehouseCode]);

  function handleSelectActiveWarehouse(whCode) {
    const allowed = assignedWarehouses.some(
      (warehouse) =>
        String(warehouse.warehouse_code || warehouse.code || "")
          .trim()
          .toUpperCase() === String(whCode || "").trim().toUpperCase(),
    );
    if (!allowed) {
      toast.error("That Warehouse Is Outside Your Role WH Scope.");
      return;
    }
    setActiveWarehouseCode(whCode);
    localStorage.setItem("wms_active_warehouse", whCode);
    toast.success(`Active Working Warehouse Set to ${whCode}`);
  }

  // Sync URL tab into backend filter when navigating to Material Master
  useEffect(() => {
    if (activePage !== "material-master") return;
    const nextStatus = parseMaterialTabParam(searchParams.get("tab"));
    setMaterialMasterFilter((prev) => {
      if (prev.stockStatus === nextStatus && prev.search === "") return prev;
      setMaterialMasterItems([]);
      setMaterialMasterTotal(0);
      setMaterialMasterPage(1);
      setMaterialMasterLoading(true);
      return { stockStatus: nextStatus, search: "" };
    });
  }, [activePage, searchParams, navResetKey, parseMaterialTabParam]);

  const handleMaterialFilterChange = useCallback(({ stockStatus, search }) => {
    setMaterialMasterFilter((prev) => {
      if (prev.stockStatus === stockStatus && prev.search === search) return prev;
      setMaterialMasterItems([]);
      setMaterialMasterTotal(0);
      setMaterialMasterPage(1);
      setMaterialMasterLoading(true);
      return { stockStatus, search };
    });
  }, []);

  const materialRequestIdRef = useRef(0);
  const lastMaterialSummaryScopeRef = useRef(null);
  const loadMaterialData = useCallback(async (
    overrideFilter = null,
    { forceSummary = false, page: pageOverride = 1 } = {},
  ) => {
    const activeFilter = overrideFilter ?? materialMasterFilter;
    const nextPage = Math.max(1, Number(pageOverride) || 1);
    const requestId = ++materialRequestIdRef.current;
    const summaryScope = String(activeWarehouseCode || "").trim().toUpperCase() || "__ALL__";
    const shouldFetchSummary = forceSummary || lastMaterialSummaryScopeRef.current !== summaryScope;

    setMaterialMasterLoading(true);
    setMaterialMasterPage(nextPage);
    try {
      const [pageResult, summary] = await Promise.all([
        loadMaterialsPage({
          page: nextPage,
          pageSize: materialMasterPageSize,
          search: activeFilter.search,
          stockStatus: activeFilter.stockStatus,
          warehouseCode: activeWarehouseCode,
        }),
        shouldFetchSummary
          ? loadMaterialStockSummary({ warehouseCode: activeWarehouseCode })
          : Promise.resolve(null),
      ]);
      if (requestId !== materialRequestIdRef.current) return;
      const rows = Array.isArray(pageResult?.items) ? pageResult.items : [];
      setMaterialMasterItems(rows);
      setMaterialMasterTotal(
        Number.isFinite(pageResult?.total) ? pageResult.total : rows.length,
      );
      if (shouldFetchSummary && summary) {
        lastMaterialSummaryScopeRef.current = summaryScope;
        setMaterialMasterSummary(summary);
      }
    } catch (err) {
      if (requestId !== materialRequestIdRef.current) return;
      toast.error(renderError(err, "Failed to load materials."));
    } finally {
      if (requestId === materialRequestIdRef.current) {
        setMaterialMasterLoading(false);
      }
    }
  }, [activeWarehouseCode, materialMasterFilter, materialMasterPageSize]);

  // Load page 1 whenever Material Master scope/filters change; page clicks use onListPageChange.
  useEffect(() => {
    if (activePage !== "material-master") return;
    void loadMaterialData(null, { page: 1 });
  }, [activePage, activeWarehouseCode, materialMasterFilter, loadMaterialData]);

  // Materials Handlers
  async function handleOpenMaterial(material) {
    if (material?.material_code && searchParams.get("material") !== material.material_code) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("material", material.material_code);
      setSearchParams(nextParams);
    }
    setMaterialDetailLoading(true);
    setMaterialGoodsReceiptsLoading(true);
    setMaterialMovementHistoryLoading(true);
    setSelectedMaterial(material);

    try {
      const [fullMaterial, quants, grHistory, moveHistory] = await Promise.all([
        loadMaterialDetail(material.material_code, { warehouseCode: activeWarehouseCode }).catch(() => null),
        loadMaterialInventoryQuants(material.material_code),
        loadMaterialGoodsReceiptHistory(material.material_code),
        loadMaterialMovementHistory(material.material_code),
      ]);
      if (fullMaterial) {
        setSelectedMaterial(fullMaterial);
      }
      setSelectedMaterialQuants(quants);
      setSelectedMaterialGoodsReceipts(grHistory);
      setSelectedMaterialMovementHistory(moveHistory);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to load material details."));
    } finally {
      setMaterialDetailLoading(false);
      setMaterialGoodsReceiptsLoading(false);
      setMaterialMovementHistoryLoading(false);
    }
  }

  function handleCloseMaterial() {
    if (searchParams.has("material")) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("material");
      setSearchParams(nextParams, { replace: true });
    }
    setSelectedMaterial(null);
    setSelectedMaterialQuants([]);
    setSelectedMaterialGoodsReceipts([]);
    setSelectedMaterialMovementHistory(null);
  }

  useEffect(() => {
    if (activePage !== "material-master") return;
    const materialCodeParam = searchParams.get("material");
    if (!materialCodeParam) {
      if (selectedMaterial) {
        setSelectedMaterial(null);
        setSelectedMaterialQuants([]);
        setSelectedMaterialGoodsReceipts([]);
        setSelectedMaterialMovementHistory(null);
      }
      return;
    }
    if (selectedMaterial?.material_code === materialCodeParam) return;
    const match = materialMasterItems.find(
      (item) => item.material_code === materialCodeParam,
    );
    void handleOpenMaterial(match || { material_code: materialCodeParam });
  }, [activePage, searchParams]);

  async function handleCreateMaterial() {
    if (
      !materialForm.material_code?.trim() ||
      !materialForm.material_name?.trim() ||
      !materialForm.base_uom?.trim()
    ) {
      toast.error("Material Code, Description, and Unit of Measure Are Required.");
      throw new Error("Validation Failed");
    }

    setWorking("material-create");
    try {
      const saved = await createMaterial(materialForm);
      toast.success(`${saved.material_code} Created Successfully.`);
      await loadMaterialData(null, { forceSummary: true });
      handleCloseMaterial();
      setMaterialMasterView("list");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create material."));
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handleUpdateMaterial() {
    if (!selectedMaterial) return;
    if (
      !materialForm.material_name?.trim() ||
      !materialForm.base_uom?.trim()
    ) {
      toast.error("Material Description and Unit of Measure Are Required.");
      throw new Error("Validation Failed");
    }

    setWorking("material-update");
    try {
      const saved = await updateMaterial(
        selectedMaterial.material_code || selectedMaterial.id,
        materialForm,
      );
      toast.success(`${saved.material_code} Updated Successfully.`);
      await loadMaterialData(null, { forceSummary: true });
      handleCloseMaterial();
      setMaterialMasterView("list");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to update material."));
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handleExportMaterials() {
    try {
      const blob = await downloadMaterialExport();
      downloadBlob(blob, `materials-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch {
      // Basic XLSX fallback
      downloadXlsx(
        `materials-${new Date().toISOString().slice(0, 10)}.xlsx`,
        ["Material Code", "Material Description", "Base Unit of Measure"],
        materials.map((m) => [m.material_code, m.material_name, m.base_uom]),
        "Materials",
      );
    }
  }

  // Goods Receipt Handlers
  async function openGoodsReceiptDetail(document) {
    setWorking(`goods-receipt-${document.id}`);
    setGoodsReceiptDetailLoading(true);
    try {
      const items = await api.get(`/warehouse/goods-receipts/${document.id}/items`, { auth: true });
      setSelectedGoodsReceipt(document);
      setGoodsReceiptItems(items);
      setSelectedGoodsReceiptItem(items[0] ?? null);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to load goods receipt items."));
    } finally {
      setGoodsReceiptDetailLoading(false);
      setWorking(null);
    }
  }

  function handleCloseGoodsReceipt() {
    setSelectedGoodsReceipt(null);
    setGoodsReceiptItems([]);
    setSelectedGoodsReceiptItem(null);
  }

  function openGoodsReceiptCreateModal() {
    setGoodsReceiptFormMode("create");
    setGoodsReceiptForm(createGoodsReceiptFormState());
    void fetchGoodsReceiptFormOptions();
  }

  function openGoodsReceiptEditModal(document) {
    void fetchGoodsReceiptFormOptions();
    setGoodsReceiptFormMode("edit");
    setEditingGoodsReceiptId(document.id);
    const meta = document.meta_json || {};
    setGoodsReceiptForm({
      document_no: document.document_no || "",
      posting_date: document.posting_date ? document.posting_date.slice(0, 10) : "",
      document_date: document.document_date ? document.document_date.slice(0, 10) : "",
      plant_code: document.plant_code || "",
      warehouse_code: document.warehouse_code || "",
      supplier_code: document.supplier_code || "",
      po_no: document.po_no || meta.po_no || "",
      reference_no: document.reference_no || meta.reference_no || "",
      po_reference_no: document.po_no || meta.po_no || "",
      remarks: document.remarks || "",
      items: document.items || [],
    });
  }

  function closeGoodsReceiptForm() {
    setGoodsReceiptFormMode(null);
    setEditingGoodsReceiptId(null);
  }

  function updateGoodsReceiptForm(field, value) {
    setGoodsReceiptForm((current) => {
      const next = {
        ...current,
        [field]: value,
      };
      if (field === "plant_code" && value !== current.plant_code) {
        next.warehouse_code = "";
      }
      return next;
    });
  }

  const goodsReceiptMaterialMap = useMemo(
    () => {
      const map = new Map();
      (materials ?? []).forEach((m) => map.set(m.material_code, m));
      (goodsReceiptFormOptions?.materials ?? []).forEach((m) => {
        const existing = map.get(m.material_code) ?? {};
        map.set(m.material_code, { ...existing, ...m });
      });
      return map;
    },
    [goodsReceiptFormOptions, materials],
  );

  function updateGoodsReceiptLine(rowKey, field, value) {
    setGoodsReceiptForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.rowKey !== rowKey) return item;
        const nextItem = { ...item, [field]: value };
        if (field === "material_code") {
          const normalizedCode = String(value).toUpperCase();
          nextItem.po_item_id = "";
          nextItem.material_code = normalizedCode;
          const matchedMaterial = goodsReceiptMaterialMap.get(normalizedCode);
          if (matchedMaterial) {
            const masterUom = String(
              matchedMaterial.base_uom ?? matchedMaterial.uom ?? "",
            ).trim();
            nextItem.material_name = matchedMaterial.material_name ?? matchedMaterial.name ?? "";
            nextItem.material_description = matchedMaterial.material_description ?? matchedMaterial.description ?? "";
            nextItem.base_uom = masterUom;
            nextItem.material_group = matchedMaterial.material_group ?? "";
            nextItem.is_batch_managed = Boolean(
              matchedMaterial.is_batch_managed ||
              matchedMaterial.tracking_type === "BATCH" ||
              matchedMaterial.tracking_type === "BATCH_MANAGED"
            );
            nextItem.is_serial_managed = Boolean(
              matchedMaterial.is_serial_managed ||
              matchedMaterial.tracking_type === "SERIAL" ||
              matchedMaterial.tracking_type === "SERIAL_MANAGED"
            );
            nextItem.uom = masterUom ? normalizeUomForForm(masterUom) : "";
            if (nextItem.is_serial_managed) {
              nextItem.batch_code = "";
              nextItem.is_batch_managed = false;
            }
          }
        }
        if (field === "is_serial_managed" && value) {
          nextItem.is_serial_managed = true;
          nextItem.is_batch_managed = false;
          nextItem.batch_code = "";
        } else if (field === "is_batch_managed" && value) {
          nextItem.is_batch_managed = true;
          nextItem.is_serial_managed = false;
        }
        return nextItem;
      }),
    }));
  }

  function addGoodsReceiptLine() {
    setGoodsReceiptForm((current) => ({
      ...current,
      items: [...current.items, createGoodsReceiptLine(`line-${Date.now()}-${current.items.length + 1}`)],
    }));
  }

  function removeGoodsReceiptLine(rowKey) {
    setGoodsReceiptForm((current) => ({
      ...current,
      items: current.items.length > 1 ? current.items.filter((item) => item.rowKey !== rowKey) : current.items,
    }));
  }

  async function handleSaveGoodsReceipt() {
    if (!goodsReceiptForm.plant_code || !goodsReceiptForm.warehouse_code || !goodsReceiptForm.supplier_code) {
      toast.error("Plant, Warehouse, and Supplier Are Required.");
      return;
    }
    const today = getTodayDateString();
    if (!goodsReceiptForm.posting_date) {
      toast.error("Posting Date Is Required.");
      return;
    }
    if (!goodsReceiptForm.document_date) {
      toast.error("PO Date Is Required.");
      return;
    }
    if (goodsReceiptForm.posting_date > today) {
      toast.error("Posting Date Cannot Be Later Than the Current Date.");
      return;
    }
    if (goodsReceiptForm.document_date > today) {
      toast.error("PO Date Cannot Be Later Than the Current Date.");
      return;
    }
    if (
      goodsReceiptForm.document_date &&
      goodsReceiptForm.posting_date &&
      goodsReceiptForm.document_date > goodsReceiptForm.posting_date
    ) {
      toast.error("PO Date Cannot Be Later Than the Posting Date.");
      return;
    }

    if (goodsReceiptForm.remarks && goodsReceiptForm.remarks.trim().length > 500) {
      toast.error("Remarks Cannot Exceed 500 Characters.");
      return;
    }

    if (!goodsReceiptForm.items || goodsReceiptForm.items.length === 0) {
      toast.error("At Least One Line Item Is Required.");
      return;
    }

    for (const [idx, item] of goodsReceiptForm.items.entries()) {
      if (!item.material_code?.trim()) {
        toast.error(`Material Is Required for Line ${idx + 1}.`);
        return;
      }
      if (!item.quantity || Number(item.quantity) <= 0) {
        toast.error(`Valid Quantity Is Required for Line ${idx + 1} (${item.material_code}).`);
        return;
      }
      if (!(item.uom || item.base_uom)?.trim()) {
        toast.error(`Unit of Measure Is Required for Line ${idx + 1} (${item.material_code}).`);
        return;
      }
      if (item.item_text && item.item_text.trim().length > 500) {
        toast.error(`Description on Line ${idx + 1} Cannot Exceed 500 Characters.`);
        return;
      }
      if (item.material_description && item.material_description.trim().length > 500) {
        toast.error(`Material Description on Line ${idx + 1} Cannot Exceed 500 Characters.`);
        return;
      }
      const batchMaterial = goodsReceiptMaterialMap.get(String(item.material_code).trim().toUpperCase());
      const needsBatchCode = Boolean(
        item.is_batch_managed || batchMaterial?.is_batch_managed ||
        ["BATCH", "BATCH_MANAGED"].includes(batchMaterial?.tracking_type)
      );
      if (needsBatchCode && !item.batch_code?.trim()) {
        toast.error(`Batch Code Is Required for Line ${idx + 1} (${item.material_code}).`);
        return;
      }
      if (item.batch_code?.trim() && item.batch_code.trim().length <= 4) {
        toast.error(`Batch Code Must Be More Than 4 Characters on Line ${idx + 1} (${item.material_code}).`);
        return;
      }
      if (item.manufacturing_date && item.manufacturing_date > today) {
        toast.error(`Manufacture Date Cannot Be Later Than Today for ${item.material_code} on Line ${idx + 1}.`);
        return;
      }
    }

    const isEditing = goodsReceiptFormMode === "edit" && editingGoodsReceiptId;
    setWorking(isEditing ? "goods-receipt-update" : "goods-receipt-create");
    try {
      const payload = {
        document_no: isEditing ? (goodsReceiptForm.document_no?.trim() || null) : null,
        posting_date: goodsReceiptForm.posting_date,
        document_date: goodsReceiptForm.document_date,
        plant_code: goodsReceiptForm.plant_code,
        warehouse_code: goodsReceiptForm.warehouse_code,
        supplier_code: goodsReceiptForm.supplier_code,
        po_no: (goodsReceiptForm.po_no || "").trim() || null,
        reference_no: (goodsReceiptForm.reference_no || "").trim() || null,
        po_reference_no: (goodsReceiptForm.po_no || "").trim() || null,
        remarks: goodsReceiptForm.remarks.trim() || null,
        items: goodsReceiptForm.items.map((item) => ({
          material_code: item.material_code.trim().toUpperCase(),
          material_name: item.material_name ? item.material_name.trim() : null,
          material_description: item.material_description ? item.material_description.trim() : null,
          base_uom: item.base_uom ? item.base_uom.trim().toUpperCase() : null,
          material_group: item.material_group ? item.material_group.trim().toUpperCase() : null,
          is_batch_managed: Boolean(item.is_batch_managed),
          is_serial_managed: Boolean(item.is_serial_managed),
          quantity: item.quantity,
          uom: resolveGoodsReceiptLineUom(
            item.uom || item.base_uom || "UNIT",
            item.base_uom || "",
          ),
          pack_type: item.pack_type ? item.pack_type.trim().toUpperCase() : null,
          unit_per_pack: item.unit_per_pack ? Number(item.unit_per_pack) : null,
          batch_code: item.batch_code ? item.batch_code.trim().toUpperCase() : null,
          manufacturing_date: item.manufacturing_date || null,
          su_no: item.su_no ? item.su_no.trim().toUpperCase() : null,
          movement_code: item.movement_code ? item.movement_code.trim().toUpperCase() : "WMSD-101",
          item_text: item.item_text ? item.item_text.trim() : null,
        })),
      };

      const saved = isEditing
        ? await api.put(`/warehouse/goods-receipts/${editingGoodsReceiptId}`, payload, { auth: true })
        : await api.post("/warehouse/goods-receipts", payload, { auth: true });

      toast.success(isEditing ? `${saved.document_no} updated.` : `${saved.document_no} created.`);
      await loadGoodsReceiptsPage(1, activeWarehouseCode);
      closeGoodsReceiptForm();
    } catch (caught) {
      toast.error(renderError(caught, "Unable to save goods receipt."));
    } finally {
      setWorking(null);
    }
  }

  async function handleDownloadGoodsReceiptExport() {
    setWorking("goods-receipt-export");
    try {
      const blob = await api.download("/warehouse/goods-receipts/export", { auth: true });
      downloadBlob(blob, "goods_receipts.xlsx");
    } catch (err) {
      toast.error(renderError(err, "Failed to export goods receipts."));
    } finally {
      setWorking(null);
    }
  }

  async function handleDownloadGoodsReceiptTemplate() {
    setWorking("goods-receipt-template");
    try {
      const blob = await api.download("/warehouse/goods-receipts/import-template", { auth: true });
      downloadBlob(blob, "goods_receipt_import_template.xlsx");
    } catch (err) {
      toast.error(renderError(err, "Failed to download template."));
    } finally {
      setWorking(null);
    }
  }

  async function handleImportGoodsReceipts() {
    if (!goodsReceiptImportFile) return;
    setWorking("goods-receipt-import");
    try {
      const formData = new FormData();
      formData.append("file", goodsReceiptImportFile);
      const result = await api.post("/warehouse/goods-receipts/import", formData, {
        auth: true,
        headers: {}, // fetch will set boundary automatically
      });
      setGoodsReceiptImportResult(result);
      if (result?.error_workbook_base64) {
        const binary = atob(result.error_workbook_base64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }
        downloadBlob(
          new Blob([bytes], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }),
          "goods_receipt_import_errors.xlsx",
        );
      }
      const failed = Number(result?.summary?.failed_count || 0);
      const succeeded = Number(result?.summary?.success_count || 0);
      if (failed > 0) {
        const firstError = result?.errors?.[0]?.message;
        toast.error(
          firstError
            ? `Import failed: ${firstError}${result.errors.length > 1 ? ` (+${result.errors.length - 1} more)` : ""}`
            : `${failed} row${failed === 1 ? "" : "s"} failed. The error file marks those columns in red.`,
          { duration: 8000 }
        );
      } else {
        toast.success(
          succeeded
            ? `${succeeded} goods receipt row${succeeded === 1 ? "" : "s"} imported successfully.`
            : "No rows were imported.",
        );
      }
      await loadGoodsReceiptsPage(1, activeWarehouseCode);
      setGoodsReceiptImportFile(null);
      setGoodsReceiptImportInputKey((c) => c + 1);
    } catch (err) {
      toast.error(renderError(err, "Import failed."));
    } finally {
      setWorking(null);
    }
  }

  // --- Orders & Reservations Handlers ---
  async function loadWarehouseOrderFormOptions() {
    try {
      const options = await api.get("/warehouse/orders/form-options", { auth: true });
      setWarehouseOrderFormOptions(options);
    } catch (e) {
      toast.error("Failed to Load Order Option");
    }
  }

  function startWarehouseOrderCreate() {
    setWarehouseOrderForm(createEmptyWarehouseOrderForm());
    void loadWarehouseDashboardInventory(activeWarehouseCode);
    void loadWarehouseOrderFormOptions();
  }

  async function openWarehouseOrderDetail(order) {
    void loadWarehouseDashboardInventory(activeWarehouseCode);
    setWarehouseOrderDetailLoading(true);
    try {
      const detail = await api.get(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedWarehouseOrder(detail);
    } finally {
      setWarehouseOrderDetailLoading(false);
    }
  }

  function closeWarehouseOrderDetail() {
    setSelectedWarehouseOrder(null);
  }

  async function handleCreateWarehouseOrder() {
    if (!warehouseOrderForm.plant_code?.trim()) {
      toast.error("Plant Code Is Required.");
      return;
    }

    const validLines = (warehouseOrderForm.lines || []).filter(
      (l) => l.material_code?.trim() && Number(l.quantity) > 0
    );

    if (validLines.length === 0) {
      toast.error("At Least One Item with Material Code and Quantity > 0 Is Required.");
      return;
    }

    const payload = {
      order_number: warehouseOrderForm.order_number?.trim() || undefined,
      order_date: warehouseOrderForm.order_date || undefined,
      plant_code: warehouseOrderForm.plant_code.trim().toUpperCase(),
      warehouse_code: warehouseOrderForm.warehouse_code?.trim()?.toUpperCase() || undefined,
      external_reference_no: warehouseOrderForm.external_reference_no?.trim() || undefined,
      process_type: warehouseOrderForm.process_type || "ISSUE",
      remarks: warehouseOrderForm.remarks?.trim() || undefined,
      items: validLines.map((l) => ({
        material_code: l.material_code.trim().toUpperCase(),
        material_name: l.material_name?.trim() || undefined,
        quantity: Number(l.quantity),
        uom: (l.uom || "EA").trim().toUpperCase(),
        item_text: l.item_text?.trim() || undefined,
      })),
    };

    // Check stock availability across order lines
    const stockWarnings = [];
    validLines.forEach((l) => {
      const code = l.material_code.trim().toUpperCase();
      const avail = inventoryByMaterialCode.get(code) ?? 0;
      const requested = Number(l.quantity) || 0;
      if (avail <= 0) {
        stockWarnings.push(`Stock for ${code} is not available.`);
      } else if (avail < requested) {
        stockWarnings.push(`Stock for ${code} is not sufficient (${avail} ${l.uom || ''} available, ${requested} ordered).`);
      }
    });

    setWorking("order-create");
    try {
      const created = await api.post("/warehouse/orders", payload, { auth: true });
      toast.success(
        created?.order_number
          ? `Order ${created.order_number} created successfully.`
          : "Order created successfully."
      );
      if (stockWarnings.length > 0) {
        stockWarnings.forEach((msg) => {
          toast.warning(msg, { duration: 6000 });
        });
      }
      await loadInitialData();
      setWarehouseOrderView("list");
    } catch (e) {
      toast.error(renderError(e, "Failed to create order"));
    } finally {
      setWorking(null);
    }
  }

  async function loadWarehouseReservationFormOptions() {
    try {
      const options = await api.get("/warehouse/reservations/form-options", { auth: true });
      setWarehouseReservationFormOptions(options);
    } catch (e) {
      toast.error("Failed to Load Reservation Option");
    }
  }

  function startWarehouseReservationCreate() {
    const plantCode =
      assignedPlants.length === 1
        ? String(assignedPlants[0].code || "").trim()
        : "";
    const warehousesForPlant = plantCode
      ? assignedWarehouses.filter(
        (warehouse) =>
          String(warehouse.plant_code || "").trim().toUpperCase() ===
          plantCode.toUpperCase(),
      )
      : [];
    const warehouseCode =
      warehousesForPlant.length === 1
        ? String(
          warehousesForPlant[0].warehouse_code ||
          warehousesForPlant[0].code ||
          "",
        ).trim()
        : "";
    setWarehouseReservationForm({
      ...createEmptyWarehouseReservationForm(),
      plant_code: plantCode,
      warehouse_code: warehouseCode,
    });
    void loadWarehouseDashboardInventory(activeWarehouseCode);
    void loadWarehouseReservationFormOptions();
  }

  async function openWarehouseReservationDetail(res) {
    void loadWarehouseDashboardInventory(activeWarehouseCode);
    setWarehouseReservationDetailLoading(true);
    try {
      const detail = await api.get(`/warehouse/reservations/${res.id}`, { auth: true });
      setSelectedWarehouseReservation(detail);
    } finally {
      setWarehouseReservationDetailLoading(false);
    }
  }

  function closeWarehouseReservationDetail() {
    setSelectedWarehouseReservation(null);
  }

  async function handleCreateWarehouseReservation() {
    if (!warehouseReservationForm.reservation_date?.trim()) {
      toast.error("Reservation Date Is Required.");
      return false;
    }
    if (!warehouseReservationForm.plant_code?.trim()) {
      toast.error("Plant Is Required.");
      return false;
    }
    if (!warehouseReservationForm.warehouse_code?.trim()) {
      toast.error("Warehouse Is Required.");
      return false;
    }

    const validLines = (warehouseReservationForm.lines || []).filter(
      (l) => l.material_code?.trim() && Number(l.quantity) > 0
    );

    if (validLines.length === 0) {
      toast.error("At Least One Item with Material Code and Quantity > 0 Is Required.");
      return false;
    }

    const payload = {
      reservation_number: warehouseReservationForm.reservation_number?.trim() || undefined,
      reservation_date: warehouseReservationForm.reservation_date || undefined,
      plant_code: warehouseReservationForm.plant_code.trim().toUpperCase(),
      warehouse_code: warehouseReservationForm.warehouse_code?.trim()?.toUpperCase() || undefined,
      external_reference_no: warehouseReservationForm.external_reference_no?.trim() || undefined,
      process_type: warehouseReservationForm.process_type || "ISSUE",
      remarks: warehouseReservationForm.remarks?.trim() || undefined,
      items: validLines.map((l) => ({
        material_code: l.material_code.trim().toUpperCase(),
        material_name: l.material_name?.trim() || undefined,
        quantity: Number(l.quantity),
        uom: (l.uom || "EA").trim().toUpperCase(),
        item_text: l.item_text?.trim() || undefined,
      })),
    };

    setWorking("create-warehouse-reservation");
    try {
      await api.post("/warehouse/reservations", payload, { auth: true });
      toast.success("Reservation Created Successfully.");
      await loadInitialData();
      setWarehouseReservationView("list");
      return true;
    } catch (e) {
      toast.error(renderError(e, "Failed to create reservation"));
      return false;
    } finally {
      setWorking(null);
    }
  }

  // Navigation shell controller
  const adminSidebarNavItems = useMemo(
    () => (!isAdminUser ? [] : getVisibleAdminNavItems(auth.permissions, isSuperAdmin, auth.user)),
    [auth.permissions, isSuperAdmin, isAdminUser, auth.user],
  );

  const sidebarOperationItems = useMemo(() => {
    if (isAdminOnly) return [];
    return [
      {
        key: "goods-receipts",
        label: "Goods Receipt (GRN)",
        hint: "Goods Received Document",
        pageKey: "goods-receipts",
        visible: canViewLabels,
        badge: overviewSummary?.goods_receipts_count ?? scopedGoodsReceipts.length,
      },
      {
        key: "material-master",
        label: "Material Master",
        hint: "Material details & inventory",
        pageKey: "material-master",
        visible: canViewMaterials,
        badge: overviewSummary?.materials_count ?? materials.length,
      },
      // {
      //   key: "warehouse-map",
      //   label: "Warehouse Map",
      //   hint: "2D floor plan & rack/bin designer",
      //   pageKey: "warehouse-map",
      //   visible: canViewInventory || canViewTasks,
      // },
      {
        key: "reports",
        label: "Report",
        hint: "GR, Issued, and Physical Inventory Report",
        pageKey: "reports",
        visible: canViewReports,
      },
    ].filter(i => i.visible);
  }, [overviewSummary, isAdminOnly, canViewLabels, canViewMaterials, canViewReports, Array.isArray(scopedGoodsReceipts) ? scopedGoodsReceipts.length : 0, Array.isArray(materials) ? materials.length : 0]);

  const sidebarSections = useMemo(() => {
    if (isAdminOnly) return [];
    return [
      {
        key: "receiving",
        label: "Inward Process",
        items: [
          {
            key: "quality-inspection",
            label: "Quality Inspection",
            pageKey: "quality-inspection",
            visible: Boolean(canViewTasks && (isSuperAdmin || isQiEnabledForActiveWarehouse)),
          },
          { key: "label-print", label: "Label Print", pageKey: "label-print", visible: canViewLabels, badge: overviewSummary?.pending_print_count ?? scopedPendingPrintCount },
          { key: "reprint", label: "Label Reprint", pageKey: "reprint", visible: canViewLabels },
          { key: "putaway", label: "Putaway", pageKey: "putaway", visible: canViewTasks, badge: overviewSummary?.pending_putaway_count ?? openPutawayTasksCount },
        ].filter(i => i.visible),
      },
      {
        key: "inventory",
        label: "Inventory",
        items: [
          // { key: "warehouse-map", label: "Warehouse Map", pageKey: "warehouse-map", visible: canViewInventory || canViewTasks },
          { key: "stock-view", label: "Bin Stock", pageKey: "stock-view", visible: canViewInventory },
          { key: "empty-bins", label: "Empty Bin", pageKey: "empty-bins", visible: canViewInventory, badge: overviewSummary?.empty_bin_count ?? scopedEmptyBins.length },
          { key: "physical-inventory", label: "Physical Inventory", pageKey: "physical-inventory", visible: canViewPhysicalInventory },
        ].filter(i => i.visible),
      },
      {
        key: "transfers",
        label: "Transfers",
        items: [
          { key: "bin-transfer", label: "Bin-to-Bin Transfer", pageKey: "bin-transfer", visible: canViewTasks },
          // { key: "storage-location-transfer", label: "SL-to-SL Transfer", pageKey: "storage-location-transfer", visible: canViewTasks },
          { key: "warehouse-transfer", label: "WH-to-WH Transfer", pageKey: "warehouse-transfer", visible: canViewTasks },
          { key: "plant-transfer", label: "Plant-to-Plant Transfer", pageKey: "plant-transfer", visible: canViewTasks },
          {
            key: "transfer-order",
            label: "Transfer Order",
            pageKey: "transfer-order",
            visible: Boolean(canViewTasks && (isSuperAdmin || activeWarehouseCode || auth.user?.warehouse_code)),
          },
        ].filter(i => i.visible),
      },
      {
        key: "issue-return",
        label: "Issue & Return",
        items: [
          { key: "warehouse-order", label: "Material Order", pageKey: "warehouse-orders", visible: false, badge: Array.isArray(warehouseOrders) ? warehouseOrders.length : 0 },
          { key: "warehouse-reservation", label: "Material Reservation", pageKey: "warehouse-reservations", visible: canViewTasks, badge: overviewSummary?.reservations_count ?? warehouseReservations.length },
          { key: "issue-order", label: "Issue Against Order", pageKey: "issue-order", visible: false },
          { key: "issue-reservation", label: "Issue Against Reservation", pageKey: "issue-reservation", visible: canViewTasks },
          { key: "return-order", label: "Return Against Order", pageKey: "return-order", visible: false },
          { key: "return-reservation", label: "Return Against Reservation", pageKey: "return-reservation", visible: canViewTasks },
        ].filter(i => i.visible),
      },
    ].filter(s => Array.isArray(s?.items) && s.items.length > 0);
  }, [
    overviewSummary,
    isAdminOnly,
    canViewLabels,
    canViewTasks,
    canViewInventory,
    canViewPhysicalInventory,
    activeWarehouseCode,
    auth.user?.warehouse_code,
    scopedPendingPrintCount,
    openPutawayTasksCount,
    tasks,
    isQiEnabledForActiveWarehouse,
    Array.isArray(scopedEmptyBins) ? scopedEmptyBins.length : 0,
    Array.isArray(warehouseOrders) ? warehouseOrders.length : 0,
    Array.isArray(warehouseReservations) ? warehouseReservations.length : 0,
  ]);

  const workspacePageTitle = useMemo(() => {
    if (activePage === "overview") return "Dashboard";
    if (activePage === "material-master") return "Material Master";
    if (activePage === "goods-receipts") return "Goods Receipt (GRN)";
    if (activePage === "quality-inspection") return "Quality Inspection";
    if (activePage === "warehouse-map" || activePage === "map") return "Warehouse Map";
    if (activePage === "stock-view") return "Bin Stock";
    if (activePage === "empty-bin" || activePage === "empty-bins") return "Empty Bin";
    if (activePage === "label-print") return "Label Print";
    if (activePage === "reprint") return "Label Reprint";
    if (activePage === "putaway") return "Putaway";
    if (activePage === "bin-transfer") return "Bin-to-Bin Transfer";
    if (activePage === "storage-location-transfer") return "SL-to-SL Transfer";
    if (activePage === "warehouse-transfer") return "WH-to-WH Transfer";
    if (activePage === "transfer-order") return "Transfer Order";
    if (activePage === "plant-transfer") return "Plant-to-Plant Transfer";
    if (activePage === "warehouse-orders" || activePage === "warehouse-order") return "Material Order";
    if (activePage === "warehouse-reservations" || activePage === "warehouse-reservation") return "Material Reservation";
    if (activePage === "issue-order") return "Issue Against Order";
    if (activePage === "issue-reservation") return "Issue Against Reservation";
    if (activePage === "return-order") return "Return Against Order";
    if (activePage === "return-reservation") return "Return Against Reservation";
    if (activePage === "supplier-return") return "Supplier Return";
    if (activePage === "reports") return "Report";
    if (activePage === "physical-inventory") return "Physical Inventory";
    if (activePage === "admin-masters") return "Master Setup";
    if (activePage === "admin-users") return "User";
    if (activePage === "admin-roles") return "Role";
    if (activePage === "admin-permissions") return "Permission";
    if (activePage === "admin-settings") return "Setting";
    if (activePage === "admin-integration") return "System Integration";
    return activePageMeta?.title ?? "Warehouse WMS";
  }, [activePage, activePageMeta]);

  function openWorkspacePage(pageKey, options = {}) {
    if (isMobileShell) setIsMobileSidebarOpen(false);

    // Start downloading the target chunk immediately (hover may already have).
    void preloadWorkspaceSection(pageKey);

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("draft");
    nextParams.delete("material");
    nextParams.delete("detail");
    if (options.tab) {
      nextParams.set("tab", options.tab);
    } else {
      nextParams.delete("tab");
    }
    if (options.fromDate) {
      nextParams.set("from", options.fromDate);
    } else {
      nextParams.delete("from");
    }
    if (options.toDate) {
      nextParams.set("to", options.toDate);
    } else {
      nextParams.delete("to");
    }
    if (pageKey === "overview") nextParams.delete("page");
    else nextParams.set("page", pageKey);

    // Keep showing the previous page until the next lazy section is ready.
    startTransition(() => {
      setNavResetKey((prev) => prev + 1);
      setSelectedGoodsReceipt(null);
      setSelectedGoodsReceiptItem(null);
      setSelectedMaterial(null);
      setSelectedWarehouseOrder(null);
      setSelectedWarehouseReservation(null);
      setGoodsReceiptView("list");
      setInboundSectionView("list");
      setTransferSectionView("list");
      setStockSectionView("list");
      setWarehouseOrderView("list");
      setWarehouseReservationView("list");
      if (pageKey === "material-master") {
        const nextStatus = parseMaterialTabParam(options.tab);
        setMaterialMasterItems([]);
        setMaterialMasterTotal(0);
        setMaterialMasterPage(1);
        setMaterialMasterLoading(true);
        setMaterialMasterFilter({ stockStatus: nextStatus, search: "" });
      }
      setSearchParams(nextParams);
    });
  }

  const handlePrefetchWorkspacePage = useCallback((pageKey) => {
    void preloadWorkspaceSection(pageKey);
  }, []);

  useEffect(() => {
    warmCommonWorkspaceSections();
  }, []);

  return (
    <WmsAppShellLayout
      pageTitle={workspacePageTitle}
      sidebar={
        <WorkspaceSidebarNav
          activePage={activePage}
          showOverview={!isAdminOnly}
          operationItems={sidebarOperationItems}
          groups={sidebarSections}
          adminNavItems={adminSidebarNavItems}
          onNavigate={(pageKey) => openWorkspacePage(pageKey)}
          onPrefetch={handlePrefetchWorkspacePage}
        />
      }
      userName={workspaceUserName}
      userRole={workspaceUserRole}
      userContact={workspacePlantName}
      activeWarehouseCode={activeWarehouseCode}
      availableWarehouses={assignedWarehouses}
      onSelectWarehouse={handleSelectActiveWarehouse}
      onSignOut={() => auth.logout()}
    >
      <AdminPage fullWidth>
        {!isWorkspaceAdminEmbedPage(activePage) &&
          activePage !== "overview" &&
          activePage !== "reports" &&
          activePage !== "materials" ? (
          <ListPageHeader title={activePageMeta.title} />
        ) : null}

        <Suspense fallback={<WorkspaceSectionFallback page={activePage} />}>
          {activePage === "overview" ? (
            <WorkspaceOverviewSection
              loading={!overviewReady || (!overviewError && overviewSummary?.includes_charts === false)}
              onRefresh={() => void prefetchOverview(activeWarehouseCode)}
              dashboardSummary={overviewSummary}
              error={overviewError}
              canViewInventory={canViewInventory}
              emptyBins={scopedEmptyBins}
              goodsReceipts={scopedGoodsReceipts}
              occupiedBinCount={scopedOccupiedBinSummaries.length}
              occupiedBinSummaries={scopedOccupiedBinSummaries}
              inventoryQuants={scopedInventoryQuants}
              pendingPrintItemsCount={scopedPendingPrintCount}
              putawayTasksCount={openPutawayTasksCount}
              putawayTasks={scopedPutawayDashboardTasks}
              putawayProgress={putawayProgressStats}
              transferProgress={binTransferProgressStats}
              binTransfers={scopedBinTransferDocuments}
              slTransferProgress={slTransferProgressStats}
              slTransfers={scopedSlTransferDocuments}
              whTransferProgress={whTransferProgressStats}
              whTransfers={scopedWhTransferDocuments}
              plantTransfers={scopedPlantTransferDocuments}
              materials={
                Array.isArray(materials) && materials.length
                  ? materials
                  : (goodsReceiptFormOptions?.materials ?? [])
              }
              tasks={scopedTasks}
              warehouseOrders={scopedWarehouseOrders}
              warehouseReservations={scopedWarehouseReservations}
              issueOrders={scopedIssueOrders}
              issueReservations={scopedIssueReservations}
              returnReservations={scopedReturnReservations}
              activeWarehouseCode={activeWarehouseCode}
              onNavigateToPage={openWorkspacePage}
              onOpenGoodsReceipt={(document) => {
                openWorkspacePage("goods-receipts");
                void openGoodsReceiptDetail(document);
              }}
            />
          ) : null}

          {activePage === "goods-receipts" ? (
            <GoodsReceiptListSection
              embedded
              loading={goodsReceiptsLoading}
              working={working}
              goodsReceipts={scopedGoodsReceipts}
              goodsReceiptItems={goodsReceiptItems}
              selectedGoodsReceipt={selectedGoodsReceipt}
              detailLoading={goodsReceiptDetailLoading}
              formMode={goodsReceiptFormMode}
              form={goodsReceiptForm}
              formLoadingOptions={goodsReceiptOptionsLoading}
              plants={assignedPlants}
              warehouses={assignedWarehouses}
              suppliers={goodsReceiptFormOptions?.suppliers ?? []}
              materials={goodsReceiptFormOptions?.materials ?? []}
              activeWarehouseCode={activeWarehouseCode}
              getMatchedMaterial={(code) => goodsReceiptMaterialMap.get(code)}
              importFile={goodsReceiptImportFile}
              importInputKey={goodsReceiptImportInputKey}
              importResult={goodsReceiptImportResult}
              canCreate={canPrintLabels}
              canEdit={isAdminUser}
              initialFromDate={searchParams.get("from") || ""}
              initialToDate={searchParams.get("to") || ""}
              listPage={goodsReceiptsPage}
              listTotal={goodsReceiptsTotal}
              listPageSize={goodsReceiptsPageSize}
              onListPageChange={(page) => void loadGoodsReceiptsPage(page, activeWarehouseCode)}
              onOpenDocument={(document) => void openGoodsReceiptDetail(document)}
              onCloseDocument={handleCloseGoodsReceipt}
              onStartEdit={(document) => openGoodsReceiptEditModal(document)}
              onStartCreate={() => openGoodsReceiptCreateModal()}
              onCloseForm={closeGoodsReceiptForm}
              onSaveForm={() => handleSaveGoodsReceipt()}
              onUpdateForm={updateGoodsReceiptForm}
              onUpdateLine={updateGoodsReceiptLine}
              onAddLine={addGoodsReceiptLine}
              onRemoveLine={removeGoodsReceiptLine}
              onDownloadTemplate={() => void handleDownloadGoodsReceiptTemplate()}
              onExport={() => void handleDownloadGoodsReceiptExport()}
              onImportFileChange={(file) => setGoodsReceiptImportFile(file)}
              onImport={() => void handleImportGoodsReceipts()}
              onViewChange={setGoodsReceiptView}
            />
          ) : null}

          {activeTab === "inbound" ? (
            <WorkspaceInboundSection
              activePage={activePage}
              activeWarehouseCode={activeWarehouseCode}
              warehouseReady={warehouseScopeReady}
              isQiEnabled={isSuperAdmin || isQiEnabledForActiveWarehouse}
              navResetKey={navResetKey}
              initialFromDate={searchParams.get("from") || ""}
              initialToDate={searchParams.get("to") || ""}
              onViewChange={(view, title) => {
                setInboundSectionView(view);
                setInboundDetailTitle(title ?? null);
              }}
              onCloseDocument={handleCloseGoodsReceipt}
              draftId={searchParams.get("draft")}
              onOperationsChanged={() => void prefetchOverview(activeWarehouseCode)}
              onDraftsChange={() => void refreshWorkspaceDrafts()}
              onNavigateToBinStock={handleNavigateToBinStock}
              onNavigateToPage={openWorkspacePage}
            />
          ) : null}

          {activeTab === "stock" ? (
            <WorkspaceStockSection
              activePage={activePage}
              activeWarehouseCode={activeWarehouseCode}
              availableWarehouses={assignedWarehouses}
              navResetKey={navResetKey}
              onViewChange={(view, selectedBin) => {
                setStockSectionView(view);
                setSelectedStockBinCode(selectedBin?.binCode ?? null);
              }}
            />
          ) : null}

          {activePage === "warehouse-map" || activePage === "map" || activeTab === "map" ? (
            <WarehouseMapView
              activeWarehouseCode={activeWarehouseCode}
              availableWarehouses={assignedWarehouses}
              inventoryQuants={scopedInventoryQuants}
              emptyBins={scopedEmptyBins}
              canManageRacks={canConfirmTasks || isSuperAdmin}
              onNavigateToBinStock={handleNavigateToBinStock}
            />
          ) : null}

          {activeTab === "transfer" ? (
            <WorkspaceTransferSection
              activePage={activePage}
              activeWarehouseCode={activeWarehouseCode}
              navResetKey={navResetKey}
              initialFromDate={searchParams.get("from") || ""}
              initialToDate={searchParams.get("to") || ""}
              onViewChange={(view, title) => {
                setTransferSectionView(view);
                setTransferDetailTitle(title ?? null);
              }}
              draftId={searchParams.get("draft")}
              draftUserId={workspaceDraftUserId}
              onDraftsChange={() => void refreshWorkspaceDrafts()}
              onNavigateToBinStock={handleNavigateToBinStock}
            />
          ) : null}

          {activeTab === "orders" ? (
            <WarehouseOrderSection
              embedded
              loading={warehouseOrdersLoading}
              navResetKey={navResetKey}
              orders={scopedWarehouseOrders}
              formOptions={warehouseOrderFormOptions}
              assignedPlants={assignedPlants}
              assignedWarehouses={assignedWarehouses}
              activeWarehouseCode={activeWarehouseCode}
              form={warehouseOrderForm}
              selectedOrder={selectedWarehouseOrder}
              detailLoading={warehouseOrderDetailLoading}
              working={working}
              canCreate={canConfirmTasks}
              inventoryByMaterialCode={inventoryByMaterialCode}
              setForm={setWarehouseOrderForm}
              onOpenOrder={openWarehouseOrderDetail}
              onCloseOrder={closeWarehouseOrderDetail}
              onStartCreate={startWarehouseOrderCreate}
              onSaveCreate={handleCreateWarehouseOrder}
              onViewChange={(view, title) => {
                setWarehouseOrderView(view);
                setWarehouseOrderDetailTitle(title ?? null);
              }}
            />
          ) : null}

          {activeTab === "reservations" ? (
            <WarehouseReservationSection
              embedded
              loading={warehouseReservationsLoading}
              navResetKey={navResetKey}
              reservations={warehouseReservations}
              formOptions={warehouseReservationFormOptions}
              assignedPlants={assignedPlants}
              assignedWarehouses={assignedWarehouses}
              activeWarehouseCode={activeWarehouseCode}
              form={warehouseReservationForm}
              selectedReservation={selectedWarehouseReservation}
              detailLoading={warehouseReservationDetailLoading}
              working={working}
              canCreate={canConfirmTasks}
              inventoryByMaterialCode={inventoryByMaterialCode}
              inventoryQuants={scopedInventoryQuants}
              setForm={setWarehouseReservationForm}
              onOpenReservation={openWarehouseReservationDetail}
              onCloseReservation={closeWarehouseReservationDetail}
              onStartCreate={startWarehouseReservationCreate}
              onSaveCreate={handleCreateWarehouseReservation}
              onViewChange={(view, title) => {
                setWarehouseReservationView(view);
                setWarehouseReservationDetailTitle(title ?? null);
              }}
            />
          ) : null}

          {activePage === "issue-documents" || activePage === "issue-order" || activePage === "issue-reservation" ? (
            <WorkspaceIssueDocumentsSection
              activePage={activePage}
              navResetKey={navResetKey}
              warehouseCode={activeWarehouseCode}
              initialTab={searchParams.get("tab") || "open"}
              initialFromDate={searchParams.get("from") || ""}
              initialToDate={searchParams.get("to") || ""}
              onViewChange={(view, title) => {
                if (activePage === "issue-order") {
                  setIssueOrderView(view);
                  setIssueOrderDetailTitle(title ?? null);
                } else if (activePage === "issue-reservation") {
                  setIssueReservationView(view);
                  setIssueReservationDetailTitle(title ?? null);
                }
              }}
            />
          ) : null}

          {activePage === "return-order" || activePage === "return-reservation" || activePage === "supplier-return" ? (
            <WorkspaceReturnSection
              activePage={activePage}
              navResetKey={navResetKey}
              initialTab={searchParams.get("tab") || "all"}
              warehouseCode={activeWarehouseCode}
              initialFromDate={searchParams.get("from") || ""}
              initialToDate={searchParams.get("to") || ""}
            />
          ) : null}

          {activePage === "physical-inventory" || activePage === "physical-documents" || activePage === "physical-counts" ? (
            <WorkspacePhysicalSection
              activePage={activePage}
              navResetKey={navResetKey}
              activeWarehouseCode={activeWarehouseCode}
            />
          ) : null}

          {activePage === "reports" ? (
            <WarehouseReportsView
              key={`reports-${navResetKey}`}
              warehouseCode={activeWarehouseCode}
              canViewGr={canViewLabels}
              canViewIssued={canViewTasks}
              canViewPi={canViewPhysicalInventory}
            />
          ) : null}

          {embeddedAdminTab && isWorkspaceAdminEmbedPage(activePage) ? (
            <AdminPortalPage
              embedded
              forcedTab={embeddedAdminTab}
              entryResetSignal={adminEmbedResetSignal}
            />
          ) : null}

          {activePage === "material-master" ? (
            <MaterialMasterSection
              key={`material-master-${materialMasterResetKey}`}
              embedded
              initialTab={searchParams.get("tab") || "ALL"}
              navResetKey={navResetKey}
              listLoading={materialMasterLoading}
              working={working}
              materials={materialMasterItems}
              stockSummary={materialMasterSummary}
              onFilterChange={handleMaterialFilterChange}
              listPage={materialMasterPage}
              listTotal={materialMasterTotal}
              listPageSize={materialMasterPageSize}
              onListPageChange={(page) => void loadMaterialData(null, { page })}
              inventoryByMaterialCode={inventoryByMaterialCodeForActiveWh}
              materialForm={materialForm}
              emptyMaterialForm={EMPTY_MATERIAL_FORM}
              selectedMaterial={selectedMaterial}
              selectedMaterialQuants={selectedMaterialQuants}
              selectedMaterialGoodsReceipts={selectedMaterialGoodsReceipts}
              selectedMaterialMovementHistory={selectedMaterialMovementHistory}
              detailLoading={materialDetailLoading}
              goodsReceiptsLoading={materialGoodsReceiptsLoading}
              movementHistoryLoading={materialMovementHistoryLoading}
              canCreate={canCreateMaterials}
              setMaterialForm={setMaterialForm}
              onOpenMaterial={(material) => void handleOpenMaterial(material)}
              onCloseMaterial={handleCloseMaterial}
              onCreateMaterial={handleCreateMaterial}
              onUpdateMaterial={handleUpdateMaterial}
              onExportMaterials={handleExportMaterials}
              onReloadMaterials={() =>
                void loadMaterialData(null, { forceSummary: true, page: materialMasterPage })
              }
              onViewChange={setMaterialMasterView}
            />
          ) : null}
        </Suspense>
      </AdminPage>
    </WmsAppShellLayout>
  );
}
