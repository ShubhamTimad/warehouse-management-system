import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/auth-context";
import { ApiError, api } from "../lib/api";
import { hasAnyPermission, hasPermission, WORKSPACE_MODULES } from "../lib/permissions";
import { WorkspaceInboundSection } from "./workspace/workspace-inbound-section";
import { WorkspaceIcon, type WorkspaceIconName } from "./workspace/workspace-icons";
import { WorkspaceIssueSection } from "./workspace/workspace-issue-section";
import { WorkspaceOverviewSection } from "./workspace/workspace-overview-section";
import { WorkspacePhysicalSection } from "./workspace/workspace-physical-section";
import { WorkspaceReturnSection } from "./workspace/workspace-return-section";
import { WorkspaceStockSection } from "./workspace/workspace-stock-section";
import { WorkspaceTransferSection } from "./workspace/workspace-transfer-section";
import type {
  BinTransferConfirmRequest,
  BinTransferCreateRequest,
  EmptyBinPublic,
  GoodsReceiptCreateRequest,
  GoodsReceiptFormOptionsPublic,
  ImportResult,
  InventoryQuantPublic,
  PlantTransferConfirmRequest,
  PlantTransferCreateRequest,
  WarehouseTaskScanResponse,
  PendingLabelItemPublic,
  PhysicalInventoryDocumentPublic,
  PhysicalInventoryItemPublic,
  WorkspaceDashboardSummary,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
  WarehouseLabelPublic,
  WarehouseTaskPublic,
} from "../types/api";

interface CameraScanner {
  start(
    cameraConfig: { facingMode: string },
    config: {
      fps: number;
      qrbox: { width: number; height: number };
      aspectRatio: number;
    },
    onSuccess: (decodedText: string) => void | Promise<void>,
    onError: (errorMessage: string, error: unknown) => void,
  ): Promise<unknown>;
  stop(): Promise<unknown>;
  clear(): void | Promise<unknown>;
}

const WORKSPACE_PAGE_KEYS = [
  "overview",
  "goods-receipts",
  "label-print",
  "reprint",
  "putaway",
  "stock-view",
  "empty-bins",
  "bin-transfer",
  "plant-transfer",
  "storage-location-transfer",
  "issue-documents",
  "issue-execution",
  "return-reservation",
  "return-order",
  "supplier-return",
  "physical-documents",
  "physical-counts",
] as const;

type WorkspacePageKey = (typeof WORKSPACE_PAGE_KEYS)[number];
type WorkspaceTab = "overview" | "inbound" | "stock" | "transfer" | "issue" | "return" | "physical";
type FlashState = { type: "success" | "error"; text: string } | null;
type MenuGroupKey = "overview" | Exclude<WorkspaceTab, "overview">;
type GoodsReceiptFormMode = "create" | "edit";

interface WorkspaceMenuItem {
  key: WorkspacePageKey;
  label: string;
  hint: string;
  pageKey: WorkspacePageKey;
  visible: boolean;
  badge?: number | string;
}

interface WorkspaceMenuGroup {
  key: MenuGroupKey;
  label: string;
  hint: string;
  visible: boolean;
  badge?: number | string;
  items: WorkspaceMenuItem[];
}

interface WorkspaceSidebarSection {
  key: string;
  label: string;
  items: WorkspaceMenuItem[];
}

interface WorkspacePageMeta {
  groupKey: MenuGroupKey;
  title: string;
  description: string;
}

interface GoodsReceiptLineDraft {
  rowKey: string;
  po_item_id: string;
  material_code: string;
  material_name: string;
  material_description: string;
  base_uom: string;
  material_group: string;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  batch_code: string;
  su_no: string;
  from_bin_code: string;
  quantity: string;
  uom: string;
  movement_code: string;
  item_text: string;
}

interface GoodsReceiptFormState {
  purchase_order_id: string;
  document_no: string;
  posting_date: string;
  document_date: string;
  plant_code: string;
  warehouse_code: string;
  supplier_code: string;
  po_reference_no: string;
  remarks: string;
  items: GoodsReceiptLineDraft[];
}

interface OccupiedBinSummary {
  key: string;
  binCode: string;
  warehouseCode: string;
  storageTypeCode: string;
  stockPositions: number;
  materialCount: number;
}

interface LabelPrintTarget {
  documentNo: string;
  itemId: string;
  lineNo: string;
  materialCode: string;
  materialName: string;
  batchCode: string | null;
  suNo: string | null;
  quantity: string;
  uom: string;
  poNumber: string;
  requestedBy: string;
  supplierCode: string;
  supplierName: string;
  grDate: string;
  labelDate: string;
  labelTime: string;
  qrPayload: string;
}

const WORKSPACE_PAGE_META: Record<WorkspacePageKey, WorkspacePageMeta> = {
  overview: {
    groupKey: "overview",
    title: "Operational command center",
    description: "Use the collapsible sidebar to open each warehouse page directly based on role permissions.",
  },
  "goods-receipts": {
    groupKey: "inbound",
    title: "Goods Received List",
    description: "Review movement type 101 GR documents before label print and PutAway.",
  },
  "label-print": {
    groupKey: "inbound",
    title: "Label Print",
    description: "Open the GR list, review the document lines, and then print warehouse labels.",
  },
  reprint: {
    groupKey: "inbound",
    title: "Label Reprint",
    description: "Open the printed label list, review one label, and then submit a controlled reprint request.",
  },
  putaway: {
    groupKey: "inbound",
    title: "Putaway",
    description: "Open the GR list, review the GR lines, and confirm bin allocation for the selected material line.",
  },
  "stock-view": {
    groupKey: "stock",
    title: "Bin Stock",
    description: "Review stock that becomes available in the bin after putaway confirmation.",
  },
  "empty-bins": {
    groupKey: "stock",
    title: "Empty Bins",
    description: "Inspect free warehouse bins and open capacity across the active plant and warehouse structure.",
  },
  "bin-transfer": {
    groupKey: "transfer",
    title: "Bin-to-Bin Transfer",
    description: "Search stock by material, select source stock, and move quantity from one warehouse bin to another.",
  },
  "plant-transfer": {
    groupKey: "transfer",
    title: "Plant-to-Plant Transfer",
    description: "Search stock by material, select destination plant bin, and move quantity across plants.",
  },
  "storage-location-transfer": {
    groupKey: "transfer",
    title: "Storage Location Transfer",
    description: "Track the planned storage-location-to-storage-location transfer flow while backend support is pending.",
  },
  "issue-documents": {
    groupKey: "issue",
    title: "Issue Documents",
    description: "Review warehouse demand documents and create issue tasks from reservations or order demand.",
  },
  "issue-execution": {
    groupKey: "issue",
    title: "Issue Execution",
    description: "Confirm picks from source bins and complete issue tasks from the desktop operator view.",
  },
  "return-reservation": {
    groupKey: "return",
    title: "Return Against Reservation",
    description: "Review reservation return documents currently exposed by the operations API.",
  },
  "return-order": {
    groupKey: "return",
    title: "Return Against Order",
    description: "Review order return documents and their current warehouse processing status.",
  },
  "supplier-return": {
    groupKey: "return",
    title: "Supplier Return",
    description: "Review vendor return documents raised against received stock.",
  },
  "physical-documents": {
    groupKey: "physical",
    title: "Inventory Count Documents",
    description: "Open inventory count sessions and review count readiness across warehouses.",
  },
  "physical-counts": {
    groupKey: "physical",
    title: "Count and Verify",
    description: "Count stock, review variances, and verify inventory count items from the desktop drawer.",
  },
};

function isWorkspacePageKey(value: string | null): value is WorkspacePageKey {
  return value !== null && (WORKSPACE_PAGE_KEYS as readonly string[]).includes(value);
}

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

function initialsFromName(value: string | null | undefined): string {
  if (!value) {
    return "WU";
  }

  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return initials || "WU";
}

function titleCaseWords(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }

  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function formatTime(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function readMetaText(meta: Record<string, unknown> | null | undefined, key: string): string | null {
  const value = meta?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function buildLabelQrMatrix(value: string, size = 25): boolean[][] {
  const matrix = Array.from({ length: size }, () => Array.from({ length: size }, () => false));

  const placeFinder = (top: number, left: number) => {
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        const border = row === 0 || row === 6 || col === 0 || col === 6;
        const center = row >= 2 && row <= 4 && col >= 2 && col <= 4;
        matrix[top + row][left + col] = border || center;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const inFinderZone =
        (row < 8 && col < 8) ||
        (row < 8 && col >= size - 8) ||
        (row >= size - 8 && col < 8);
      if (inFinderZone) {
        continue;
      }

      const bit =
        (((hash >>> ((row + col) % 24)) & 1) ^
          ((row * 13 + col * 7 + value.length) % 2) ^
          ((row * col) % 3 === 0 ? 1 : 0)) === 1;
      matrix[row][col] = bit;
    }
  }

  return matrix;
}

function LabelQrPreview({ value }: { value: string }) {
  const matrix = buildLabelQrMatrix(value);
  return (
    <svg viewBox={`0 0 ${matrix.length} ${matrix.length}`} role="img" aria-label="Label QR preview">
      <rect width={matrix.length} height={matrix.length} fill="#ffffff" />
      {matrix.flatMap((row, rowIndex) =>
        row.map((cell, columnIndex) =>
          cell ? (
            <rect
              key={`${rowIndex}-${columnIndex}`}
              x={columnIndex}
              y={rowIndex}
              width={1}
              height={1}
              fill="#101018"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

function parseQuantityValue(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getTaskRemainingQuantity(task: WarehouseTaskPublic | null): number {
  if (!task) {
    return 0;
  }

  return Math.max(0, parseQuantityValue(task.planned_qty) - parseQuantityValue(task.confirmed_qty));
}

function getSuggestedPutawayConfirmQty(task: WarehouseTaskPublic | null): string {
  if (!task) {
    return "";
  }

  if (task.is_serial_managed) {
    const availableSerialScans = Math.max(0, task.valid_serial_scan_count - parseQuantityValue(task.confirmed_qty));
    return availableSerialScans > 0 ? String(availableSerialScans) : "";
  }

  const remaining = getTaskRemainingQuantity(task);
  return remaining > 0 ? String(remaining) : "";
}

function buildNextSerialQrPayload(task: WarehouseTaskPublic | null): string | null {
  if (!task?.is_serial_managed || !task.material_qr_payload || !task.required_scan_count) {
    return null;
  }

  const nextSequence = task.valid_serial_scan_count + 1;
  if (nextSequence > task.required_scan_count) {
    return null;
  }

  return `${task.material_qr_payload}|SER|${String(nextSequence).padStart(4, "0")}`;
}

function renderError(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    return caught.message;
  }

  if (caught instanceof Error) {
    return caught.message;
  }

  return fallback;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function workspaceNavIconName(pageKey: WorkspacePageKey): WorkspaceIconName {
  switch (pageKey) {
    case "overview":
      return "dashboard";
    case "goods-receipts":
      return "goods-receipt";
    case "label-print":
      return "label-print";
    case "reprint":
      return "reprint";
    case "putaway":
      return "putaway";
    case "stock-view":
      return "bin-stock";
    case "empty-bins":
      return "empty-bin";
    case "bin-transfer":
      return "bin-transfer";
    case "plant-transfer":
      return "plant-transfer";
    case "storage-location-transfer":
      return "storage-transfer";
    case "issue-documents":
      return "issue-document";
    case "issue-execution":
      return "issue-execution";
    case "return-reservation":
      return "return";
    case "return-order":
      return "return";
    case "supplier-return":
      return "return";
    case "physical-documents":
      return "physical-inventory";
    case "physical-counts":
      return "physical-inventory";
    default:
      return "dashboard";
  }
}

function firstDefinedText(
  ...values: Array<string | null | undefined>
): string | null {
  for (const value of values) {
    if (value && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function normalizeStatus(status: string | null | undefined): string {
  if (!status) {
    return "Unknown";
  }

  return status.replace(/_/g, " ");
}

function statusTone(status: string | null | undefined): "success" | "warning" | "danger" | "active" | "neutral" {
  const normalized = (status ?? "").toLowerCase();

  if (
    normalized.includes("completed") ||
    normalized.includes("verified") ||
    normalized.includes("stored") ||
    normalized.includes("counted") ||
    normalized.includes("active")
  ) {
    return "success";
  }

  if (normalized.includes("open") || normalized.includes("in_progress") || normalized.includes("created")) {
    return "active";
  }

  if (normalized.includes("pending") || normalized.includes("partial") || normalized.includes("draft")) {
    return "warning";
  }

  if (normalized.includes("blocked") || normalized.includes("cancel") || normalized.includes("error")) {
    return "danger";
  }

  return "neutral";
}

function StatusBadge({ status }: { status: string | null | undefined }) {
  return <span className={`status-badge status-badge--${statusTone(status)}`}>{normalizeStatus(status)}</span>;
}

function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

function createGoodsReceiptLine(rowKey: string): GoodsReceiptLineDraft {
  return {
    rowKey,
    po_item_id: "",
    material_code: "",
    material_name: "",
    material_description: "",
    base_uom: "",
    material_group: "",
    is_batch_managed: false,
    is_serial_managed: false,
    batch_code: "",
    su_no: "",
    from_bin_code: "",
    quantity: "",
    uom: "EA",
    movement_code: "WMSD-101",
    item_text: "",
  };
}

function createGoodsReceiptFormState(): GoodsReceiptFormState {
  const today = todayInputValue();
  return {
    purchase_order_id: "",
    document_no: "",
    posting_date: today,
    document_date: today,
    plant_code: "",
    warehouse_code: "",
    supplier_code: "",
    po_reference_no: "",
    remarks: "",
    items: [createGoodsReceiptLine(`line-${Date.now()}`)],
  };
}

export function WarehouseWorkspacePage() {
  const auth = useAuth();
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = auth.permissions;
  const [flash, setFlash] = useState<FlashState>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileShell, setIsMobileShell] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const [goodsReceipts, setGoodsReceipts] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedGoodsReceipt, setSelectedGoodsReceipt] = useState<WarehouseDocumentPublic | null>(null);
  const [goodsReceiptItems, setGoodsReceiptItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [selectedGoodsReceiptItem, setSelectedGoodsReceiptItem] = useState<WarehouseDocumentItemPublic | null>(null);
  const [goodsReceiptImportFile, setGoodsReceiptImportFile] = useState<File | null>(null);
  const [goodsReceiptImportResult, setGoodsReceiptImportResult] = useState<ImportResult | null>(null);
  const [goodsReceiptImportInputKey, setGoodsReceiptImportInputKey] = useState(0);
  const [isGoodsReceiptCreateOpen, setIsGoodsReceiptCreateOpen] = useState(false);
  const [isGoodsReceiptDetailsOpen, setIsGoodsReceiptDetailsOpen] = useState(false);
  const [goodsReceiptFormMode, setGoodsReceiptFormMode] = useState<GoodsReceiptFormMode>("create");
  const [editingGoodsReceiptId, setEditingGoodsReceiptId] = useState<string | null>(null);
  const [goodsReceiptFormOptions, setGoodsReceiptFormOptions] = useState<GoodsReceiptFormOptionsPublic | null>(null);
  const [goodsReceiptForm, setGoodsReceiptForm] = useState<GoodsReceiptFormState>(() => createGoodsReceiptFormState());
  const [pendingPrintItems, setPendingPrintItems] = useState<PendingLabelItemPublic[]>([]);
  const [selectedPrintItem, setSelectedPrintItem] = useState<PendingLabelItemPublic | null>(null);
  const [printCopies, setPrintCopies] = useState(1);
  const [printerName, setPrinterName] = useState("");
  const [isLabelPreviewOpen, setIsLabelPreviewOpen] = useState(false);
  const [labelPreviewStamp, setLabelPreviewStamp] = useState<string | null>(null);

  const [labels, setLabels] = useState<WarehouseLabelPublic[]>([]);
  const [selectedLabel, setSelectedLabel] = useState<WarehouseLabelPublic | null>(null);
  const [reprintCopies, setReprintCopies] = useState(1);
  const [reprintReason, setReprintReason] = useState("");

  const [issueOrders, setIssueOrders] = useState<WarehouseDocumentPublic[]>([]);
  const [issueReservations, setIssueReservations] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedIssueDocument, setSelectedIssueDocument] = useState<WarehouseDocumentPublic | null>(null);
  const [tasks, setTasks] = useState<WarehouseTaskPublic[]>([]);
  const [selectedTask, setSelectedTask] = useState<WarehouseTaskPublic | null>(null);
  const [putawayEntryStage, setPutawayEntryStage] = useState<"list" | "detail">("list");
  const [taskPriority, setTaskPriority] = useState("MEDIUM");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [putawayConfirmQty, setPutawayConfirmQty] = useState("");
  const [putawayMaterialScanInput, setPutawayMaterialScanInput] = useState("");
  const [putawayDestinationBinId, setPutawayDestinationBinId] = useState("");
  const [putawayDestinationBinCode, setPutawayDestinationBinCode] = useState("");
  const [putawayDestinationBinInput, setPutawayDestinationBinInput] = useState("");
  const [putawayFeedback, setPutawayFeedback] = useState<FlashState>(null);
  type CameraScanTarget =
  | "putaway-material"
  | "putaway-bin"
  | "bin-transfer-material"
  | "bin-transfer-bin";

const [cameraScanTarget, setCameraScanTarget] = useState<CameraScanTarget | null>(null);
  const [issueConfirmQty, setIssueConfirmQty] = useState("");
  const [issueStorageUnitId, setIssueStorageUnitId] = useState("");

  const [inventoryQuants, setInventoryQuants] = useState<InventoryQuantPublic[]>([]);
  const [emptyBins, setEmptyBins] = useState<EmptyBinPublic[]>([]);
  const [dashboardSummary, setDashboardSummary] = useState<WorkspaceDashboardSummary | null>(null);

  const [physicalDocs, setPhysicalDocs] = useState<PhysicalInventoryDocumentPublic[]>([]);
  const [selectedPhysicalDoc, setSelectedPhysicalDoc] = useState<PhysicalInventoryDocumentPublic | null>(null);
  const [physicalItems, setPhysicalItems] = useState<PhysicalInventoryItemPublic[]>([]);
  const [selectedPhysicalItem, setSelectedPhysicalItem] = useState<PhysicalInventoryItemPublic | null>(null);
  const [countedQty, setCountedQty] = useState("");
  const [countRemarks, setCountRemarks] = useState("");
  const [verifyRemarks, setVerifyRemarks] = useState("");

  const [returnOrders, setReturnOrders] = useState<WarehouseDocumentPublic[]>([]);
  const [returnReservations, setReturnReservations] = useState<WarehouseDocumentPublic[]>([]);
  const [supplierReturns, setSupplierReturns] = useState<WarehouseDocumentPublic[]>([]);
  const [binTransfers, setBinTransfers] = useState<WarehouseDocumentPublic[]>([]);
  const [plantTransfers, setPlantTransfers] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedBinTransfer, setSelectedBinTransfer] = useState<WarehouseDocumentPublic | null>(null);
  const [selectedBinTransferItems, setSelectedBinTransferItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [binTransferMaterialQuery, setBinTransferMaterialQuery] = useState("");
  const [selectedBinTransferQuantId, setSelectedBinTransferQuantId] = useState("");
  const [binTransferQuantity, setBinTransferQuantity] = useState("");
  const [binTransferFromBinCode, setBinTransferFromBinCode] = useState("");
  const [binTransferToBinCode, setBinTransferToBinCode] = useState("");
  const [binTransferReferenceNo, setBinTransferReferenceNo] = useState("");
  const [binTransferRemarks, setBinTransferRemarks] = useState("");
  const [binTransferFeedback, setBinTransferFeedback] = useState<FlashState>(null);
  const [selectedPlantTransfer, setSelectedPlantTransfer] = useState<WarehouseDocumentPublic | null>(null);
  const [selectedPlantTransferItems, setSelectedPlantTransferItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [plantTransferMaterialQuery, setPlantTransferMaterialQuery] = useState("");
  const [selectedPlantTransferQuantId, setSelectedPlantTransferQuantId] = useState("");
  const [plantTransferQuantity, setPlantTransferQuantity] = useState("");
  const [plantTransferFromBinCode, setPlantTransferFromBinCode] = useState("");
  const [plantTransferToBinCode, setPlantTransferToBinCode] = useState("");
  const [plantTransferReferenceNo, setPlantTransferReferenceNo] = useState("");
  const [plantTransferRemarks, setPlantTransferRemarks] = useState("");
  const [plantTransferFeedback, setPlantTransferFeedback] = useState<FlashState>(null);

  const canViewLabels = hasPermission(permissions, "warehouse_ops.labels.view");
  const canPrintLabels = hasPermission(permissions, "warehouse_ops.labels.print");
  const canReprintLabels = hasPermission(permissions, "warehouse_ops.labels.reprint");
  const canViewTasks = hasPermission(permissions, "warehouse_ops.tasks.view");
  const canScanTasks = hasPermission(permissions, "warehouse_ops.tasks.scan");
  const canConfirmTasks = hasPermission(permissions, "warehouse_ops.tasks.confirm");
  const canViewInventory = hasPermission(permissions, "warehouse_ops.inventory.view");
  const canViewPhysical = hasPermission(permissions, "warehouse_ops.physical_inventory.view");
  const canCountPhysical = hasPermission(permissions, "warehouse_ops.physical_inventory.count");
  const canVerifyPhysical = hasPermission(permissions, "warehouse_ops.physical_inventory.verify");

  const availableModules = useMemo(
    () =>
      WORKSPACE_MODULES.filter((module) =>
        hasAnyPermission(
          permissions,
          module.permissions.length ? module.permissions : ["warehouse_ops.tasks.view"],
        ),
      ),
    [permissions],
  );

  const putawayTasks = useMemo(
    () => tasks.filter((task) => task.task_type === "PUTAWAY"),
    [tasks],
  );

  const issueExecutionTasks = useMemo(
    () => tasks.filter((task) => task.task_type !== "PUTAWAY"),
    [tasks],
  );

  const activePutawayTask = useMemo(
    () => (selectedTask?.task_type === "PUTAWAY" ? selectedTask : putawayTasks[0] ?? null),
    [putawayTasks, selectedTask],
  );

  const activeIssueTask = useMemo(
    () => (selectedTask && selectedTask.task_type !== "PUTAWAY" ? selectedTask : issueExecutionTasks[0] ?? null),
    [issueExecutionTasks, selectedTask],
  );

  const availablePutawayBins = useMemo(() => {
    if (!activePutawayTask?.warehouse_code) {
      return emptyBins;
    }

    const sameWarehouseBins = emptyBins.filter((bin) => bin.warehouse_code === activePutawayTask.warehouse_code);
    return sameWarehouseBins.length > 0 ? sameWarehouseBins : emptyBins;
  }, [activePutawayTask?.warehouse_code, emptyBins]);

  const selectedPutawayBin = useMemo(
    () =>
      emptyBins.find((bin) => bin.bin_id === putawayDestinationBinId) ??
      emptyBins.find((bin) => bin.bin_code === putawayDestinationBinCode) ??
      null,
    [emptyBins, putawayDestinationBinCode, putawayDestinationBinId],
  );

  const putawayRemainingQty = useMemo(
    () => getTaskRemainingQuantity(activePutawayTask),
    [activePutawayTask],
  );

  const putawayMaterialQrPayload = useMemo(
    () => activePutawayTask?.material_qr_payload ?? null,
    [activePutawayTask],
  );

  const putawayNextSerialQrPayload = useMemo(
    () => buildNextSerialQrPayload(activePutawayTask),
    [activePutawayTask],
  );

  const putawayMaterialScanProgress = useMemo(() => {
    if (!activePutawayTask) {
      return { current: 0, required: 0 };
    }

    return activePutawayTask.is_serial_managed
      ? {
          current: activePutawayTask.valid_serial_scan_count,
          required: activePutawayTask.required_scan_count ?? 0,
        }
      : {
          current: Math.min(activePutawayTask.valid_material_scan_count, 1),
          required: activePutawayTask.required_scan_count ?? 1,
        };
  }, [activePutawayTask]);

  const selectedBinTransferQuant = useMemo(
    () => inventoryQuants.find((quant) => quant.id === selectedBinTransferQuantId) ?? null,
    [inventoryQuants, selectedBinTransferQuantId],
  );

  const selectedPlantTransferQuant = useMemo(
    () => inventoryQuants.find((quant) => quant.id === selectedPlantTransferQuantId) ?? null,
    [inventoryQuants, selectedPlantTransferQuantId],
  );

  const goodsReceiptPlants = goodsReceiptFormOptions?.plants ?? [];
  const goodsReceiptSuppliers = goodsReceiptFormOptions?.suppliers ?? [];
  const goodsReceiptMaterials = goodsReceiptFormOptions?.materials ?? [];
  const goodsReceiptPurchaseOrders = goodsReceiptFormOptions?.purchase_orders ?? [];
  const goodsReceiptWarehouses = useMemo(
    () =>
      (goodsReceiptFormOptions?.warehouses ?? []).filter(
        (warehouse) =>
          !goodsReceiptForm.plant_code ||
          warehouse.plant_code === goodsReceiptForm.plant_code,
      ),
    [goodsReceiptForm.plant_code, goodsReceiptFormOptions?.warehouses],
  );
  const goodsReceiptBins = useMemo(
    () =>
      (goodsReceiptFormOptions?.bins ?? []).filter(
        (bin) =>
          (!goodsReceiptForm.plant_code || bin.plant_code === goodsReceiptForm.plant_code) &&
          (!goodsReceiptForm.warehouse_code || bin.warehouse_code === goodsReceiptForm.warehouse_code),
      ),
    [goodsReceiptForm.plant_code, goodsReceiptForm.warehouse_code, goodsReceiptFormOptions?.bins],
  );
  const goodsReceiptMaterialMap = useMemo(
    () => new Map(goodsReceiptMaterials.map((material) => [material.material_code, material])),
    [goodsReceiptMaterials],
  );
  const goodsReceiptPurchaseOrderMap = useMemo(
    () => new Map(goodsReceiptPurchaseOrders.map((purchaseOrder) => [purchaseOrder.id, purchaseOrder])),
    [goodsReceiptPurchaseOrders],
  );

  const transferSourceCandidates = useMemo(() => {
    const normalizedQuery = binTransferMaterialQuery.trim().toLowerCase();
    const candidates = inventoryQuants
      .filter((quant) => quant.bin_code && Number.parseFloat(quant.available_qty) > 0)
      .sort((left, right) => {
        const codeCompare = left.material_code.localeCompare(right.material_code);
        if (codeCompare !== 0) {
          return codeCompare;
        }

        return Number.parseFloat(right.available_qty) - Number.parseFloat(left.available_qty);
      });

    if (!normalizedQuery) {
      return candidates.slice(0, 8);
    }

    const exactCodeMatches = candidates.filter((quant) => quant.material_code.toLowerCase() === normalizedQuery);
    const partialMatches = candidates.filter((quant) => {
      const haystack = [
        quant.material_code,
        quant.material_name,
        quant.bin_code ?? "",
        quant.batch_code ?? "",
        quant.su_no ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });

    return [...exactCodeMatches, ...partialMatches.filter((quant) => quant.material_code.toLowerCase() !== normalizedQuery)]
      .filter((quant, index, rows) => rows.findIndex((row) => row.id === quant.id) === index)
      .slice(0, 12);
  }, [binTransferMaterialQuery, inventoryQuants]);

  const plantTransferSourceCandidates = useMemo(() => {
    const normalizedQuery = plantTransferMaterialQuery.trim().toLowerCase();
    const candidates = inventoryQuants
      .filter((quant) => quant.bin_code && Number.parseFloat(quant.available_qty) > 0)
      .sort((left, right) => {
        const codeCompare = left.material_code.localeCompare(right.material_code);
        if (codeCompare !== 0) {
          return codeCompare;
        }

        return Number.parseFloat(right.available_qty) - Number.parseFloat(left.available_qty);
      });

    if (!normalizedQuery) {
      return candidates.slice(0, 8);
    }

    const exactCodeMatches = candidates.filter((quant) => quant.material_code.toLowerCase() === normalizedQuery);
    const partialMatches = candidates.filter((quant) => {
      const haystack = [
        quant.material_code,
        quant.material_name,
        quant.bin_code ?? "",
        quant.batch_code ?? "",
        quant.su_no ?? "",
        quant.plant_code ?? "",
        quant.warehouse_code ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });

    return [...exactCodeMatches, ...partialMatches.filter((quant) => quant.material_code.toLowerCase() !== normalizedQuery)]
      .filter((quant, index, rows) => rows.findIndex((row) => row.id === quant.id) === index)
      .slice(0, 12);
  }, [inventoryQuants, plantTransferMaterialQuery]);

  const knownTransferBins = useMemo(() => {
    const bins = new Map<
      string,
      {
        bin_code: string;
        bin_name: string | null;
        plant_code: string | null;
        plant_name: string | null;
        warehouse_code: string | null;
        warehouse_name: string | null;
        storage_type_code: string | null;
      }
    >();

    emptyBins.forEach((bin) => {
      bins.set(bin.bin_code, {
        bin_code: bin.bin_code,
        bin_name: bin.bin_name,
        plant_code: bin.plant_code,
        plant_name: bin.plant_name,
        warehouse_code: bin.warehouse_code,
        warehouse_name: bin.warehouse_name,
        storage_type_code: bin.storage_type_code,
      });
    });

    inventoryQuants.forEach((quant) => {
      if (!quant.bin_code || bins.has(quant.bin_code)) {
        return;
      }

      bins.set(quant.bin_code, {
        bin_code: quant.bin_code,
        bin_name: null,
        plant_code: quant.plant_code,
        plant_name: quant.plant_name,
        warehouse_code: quant.warehouse_code,
        warehouse_name: quant.warehouse_name,
        storage_type_code: quant.storage_type_code,
      });
    });

    return bins;
  }, [emptyBins, inventoryQuants]);

  const suggestedTransferBins = useMemo(() => {
    if (!selectedBinTransferQuant?.warehouse_code) {
      return emptyBins.slice(0, 6);
    }

    const sameWarehouseBins = emptyBins.filter(
      (bin) => bin.warehouse_code === selectedBinTransferQuant.warehouse_code,
    );
    if (sameWarehouseBins.length > 0) {
      return sameWarehouseBins.slice(0, 6);
    }

    const samePlantBins = emptyBins.filter(
      (bin) => bin.plant_code === selectedBinTransferQuant.plant_code,
    );
    return (samePlantBins.length > 0 ? samePlantBins : emptyBins).slice(0, 6);
  }, [emptyBins, selectedBinTransferQuant?.plant_code, selectedBinTransferQuant?.warehouse_code]);

  const suggestedPlantTransferBins = useMemo(() => {
    if (!selectedPlantTransferQuant?.plant_code) {
      return emptyBins.slice(0, 6);
    }

    const crossPlantBins = emptyBins.filter(
      (bin) => bin.plant_code && bin.plant_code !== selectedPlantTransferQuant.plant_code,
    );
    return (crossPlantBins.length > 0 ? crossPlantBins : emptyBins).slice(0, 6);
  }, [emptyBins, selectedPlantTransferQuant?.plant_code]);

  const selectedPlantTransferDestination = useMemo(() => {
    const normalizedCode = plantTransferToBinCode.trim().toUpperCase();
    if (!normalizedCode) {
      return null;
    }
    return knownTransferBins.get(normalizedCode) ?? null;
  }, [knownTransferBins, plantTransferToBinCode]);

  const occupiedBinSummaries = useMemo<OccupiedBinSummary[]>(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        binCode: string;
        warehouseCode: string;
        storageTypeCode: string;
        stockPositions: number;
        materialCodes: Set<string>;
      }
    >();

    inventoryQuants.forEach((quant) => {
      if (!quant.bin_code) {
        return;
      }

      const key = `${quant.warehouse_code ?? "-"}::${quant.bin_code}`;
      const current =
        grouped.get(key) ??
        {
          key,
          binCode: quant.bin_code,
          warehouseCode: quant.warehouse_code ?? "-",
          storageTypeCode: quant.storage_type_code ?? "-",
          stockPositions: 0,
          materialCodes: new Set<string>(),
        };

      current.stockPositions += 1;
      current.materialCodes.add(quant.material_code);
      grouped.set(key, current);
    });

    return Array.from(grouped.values())
      .map((entry) => ({
        key: entry.key,
        binCode: entry.binCode,
        warehouseCode: entry.warehouseCode,
        storageTypeCode: entry.storageTypeCode,
        stockPositions: entry.stockPositions,
        materialCount: entry.materialCodes.size,
      }))
      .sort((left, right) => right.stockPositions - left.stockPositions || left.binCode.localeCompare(right.binCode));
  }, [inventoryQuants]);

  const issueDocuments = useMemo(
    () => [...issueOrders, ...issueReservations],
    [issueOrders, issueReservations],
  );

  const occupiedBinCount = occupiedBinSummaries.length;
  const totalKnownBinCount = useMemo(() => {
    const keys = new Set<string>();

    emptyBins.forEach((bin) => {
      keys.add(`${bin.warehouse_code}::${bin.bin_code}`);
    });
    occupiedBinSummaries.forEach((bin) => {
      keys.add(bin.key);
    });

    return keys.size;
  }, [emptyBins, occupiedBinSummaries]);

  const warehouseCoverageCount = useMemo(() => {
    const warehouses = new Set<string>();

    inventoryQuants.forEach((quant) => {
      if (quant.warehouse_code) {
        warehouses.add(quant.warehouse_code);
      }
    });
    emptyBins.forEach((bin) => {
      if (bin.warehouse_code) {
        warehouses.add(bin.warehouse_code);
      }
    });

    return warehouses.size;
  }, [emptyBins, inventoryQuants]);

  const overviewMetrics = useMemo(
    () => [
      { label: "GR items pending print", value: pendingPrintItems.length },
      { label: "PutAway tasks", value: putawayTasks.length },
      { label: "Issue execution tasks", value: issueExecutionTasks.length },
      { label: "PI documents", value: physicalDocs.length },
      ...(canViewInventory
        ? [
            { label: "Empty bins available", value: emptyBins.length },
            { label: "Bins in use", value: occupiedBinCount },
          ]
        : []),
    ],
    [
      canViewInventory,
      emptyBins.length,
      issueExecutionTasks.length,
      occupiedBinCount,
      pendingPrintItems.length,
      physicalDocs.length,
      putawayTasks.length,
    ],
  );

  useEffect(() => {
    void loadWorkspaceData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activePutawayTask) {
      setPutawayConfirmQty("");
      setPutawayMaterialScanInput("");
      setPutawayDestinationBinId("");
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinInput("");
      setPutawayFeedback(null);
      return;
    }

    setPutawayMaterialScanInput("");
    setPutawayDestinationBinId(activePutawayTask.to_bin_id ?? "");
    setPutawayDestinationBinCode(activePutawayTask.to_bin_code ?? "");
    setPutawayDestinationBinInput(activePutawayTask.to_bin_code ?? "");
    setPutawayFeedback(null);
  }, [activePutawayTask?.id]);

  useEffect(() => {
    setPutawayConfirmQty(getSuggestedPutawayConfirmQty(activePutawayTask));
  }, [
    activePutawayTask?.id,
    activePutawayTask?.planned_qty,
    activePutawayTask?.confirmed_qty,
    activePutawayTask?.valid_material_scan_count,
    activePutawayTask?.valid_serial_scan_count,
  ]);

  useEffect(() => {
    if (!activeIssueTask) {
      setIssueConfirmQty("");
      setIssueStorageUnitId("");
      return;
    }

    setIssueConfirmQty(activeIssueTask.confirmed_qty !== "0" ? activeIssueTask.confirmed_qty : activeIssueTask.planned_qty);
    setIssueStorageUnitId(activeIssueTask.storage_unit_id ?? "");
  }, [activeIssueTask]);

  useEffect(() => {
    if (!selectedBinTransferQuant) {
      setBinTransferQuantity("");
      setBinTransferFromBinCode("");
      setBinTransferToBinCode("");
      return;
    }

    setBinTransferQuantity("");
    setBinTransferFromBinCode(selectedBinTransferQuant.bin_code ?? "");
    setBinTransferToBinCode("");
    setBinTransferFeedback(null);
  }, [selectedBinTransferQuant?.id]);

  useEffect(() => {
    if (!selectedPlantTransferQuant) {
      setPlantTransferQuantity("");
      setPlantTransferFromBinCode("");
      setPlantTransferToBinCode("");
      return;
    }

    setPlantTransferQuantity("");
    setPlantTransferFromBinCode(selectedPlantTransferQuant.bin_code ?? "");
    setPlantTransferToBinCode("");
    setPlantTransferFeedback(null);
  }, [selectedPlantTransferQuant?.id]);

  async function loadWorkspaceData() {
    setLoading(true);
    setFlash(null);

    try {
      const results = await Promise.allSettled([
        loadDashboardData(),
        loadLabelData(),
        loadTaskData(),
        loadInventoryData(),
        loadPhysicalData(),
        loadTransferData(),
      ]);

      const failed = results.find((result) => result.status === "rejected");
      if (failed && failed.status === "rejected") {
        setFlash({
          type: "error",
          text: renderError(failed.reason, "One or more workspace panels failed to load."),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboardData() {
    const summary = await api.get<WorkspaceDashboardSummary>("/dashboard/summary", { auth: true });
    setDashboardSummary(summary);
  }

  async function loadLabelData() {
    if (!canViewLabels) {
      return;
    }

    const [pending, labelRows, receiptRows] = await Promise.all([
      api.get<PendingLabelItemPublic[]>("/warehouse/labels/pending-print?limit=200", { auth: true }),
      api.get<WarehouseLabelPublic[]>("/warehouse/labels?limit=200", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/goods-receipts?limit=100", { auth: true }),
    ]);

    setPendingPrintItems(pending);
    setLabels(labelRows);
    setGoodsReceipts(receiptRows);
    setSelectedPrintItem((current) => current ?? pending[0] ?? null);
    setSelectedLabel((current) => current ?? labelRows[0] ?? null);

    const nextGoodsReceipt =
      receiptRows.find((document) => document.id === selectedGoodsReceipt?.id) ?? receiptRows[0] ?? null;
    if (!nextGoodsReceipt) {
      setSelectedGoodsReceipt(null);
      setGoodsReceiptItems([]);
      setSelectedGoodsReceiptItem(null);
      return;
    }

    const receiptItems = await api.get<WarehouseDocumentItemPublic[]>(
      `/warehouse/goods-receipts/${nextGoodsReceipt.id}/items`,
      { auth: true },
    );
    setSelectedGoodsReceipt(nextGoodsReceipt);
    setGoodsReceiptItems(receiptItems);
    setSelectedGoodsReceiptItem(
      receiptItems.find((item) => item.id === selectedGoodsReceiptItem?.id)
        ?? receiptItems[0]
        ?? null,
    );
  }

  async function openGoodsReceiptCreateModal() {
    setWorking("goods-receipt-form-options");
    setFlash(null);

    try {
      const options = await loadGoodsReceiptFormOptions();
      const defaultPlant = options.plants[0]?.code ?? "";
      const defaultWarehouse =
        options.warehouses.find((warehouse) => warehouse.plant_code === defaultPlant)?.warehouse_code ?? "";
      const defaultBin =
        options.bins.find((bin) => bin.plant_code === defaultPlant && bin.warehouse_code === defaultWarehouse)?.bin_code
        ?? "";

      setGoodsReceiptFormMode("create");
      setEditingGoodsReceiptId(null);
      setGoodsReceiptForm({
        ...createGoodsReceiptFormState(),
        plant_code: defaultPlant,
        warehouse_code: defaultWarehouse,
        supplier_code: options.suppliers[0]?.supplier_code ?? "",
        items: [
          {
            ...createGoodsReceiptLine(`line-${Date.now()}`),
            from_bin_code: defaultBin,
          },
        ],
      });
      setIsGoodsReceiptCreateOpen(true);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load the GR creation form."),
      });
    } finally {
      setWorking(null);
    }
  }

  function closeGoodsReceiptFormModal() {
    setIsGoodsReceiptCreateOpen(false);
    setGoodsReceiptFormMode("create");
    setEditingGoodsReceiptId(null);
    setGoodsReceiptForm(createGoodsReceiptFormState());
  }

  async function openGoodsReceiptDetailsModal(document: WarehouseDocumentPublic) {
    const items = await handleOpenGoodsReceipt(document);
    if (!items) {
      return;
    }
    setIsGoodsReceiptDetailsOpen(true);
  }

  async function openGoodsReceiptEditModal(document: WarehouseDocumentPublic) {
    setWorking("goods-receipt-form-options");
    setFlash(null);

    try {
      const items =
        selectedGoodsReceipt?.id === document.id && goodsReceiptItems.length > 0
          ? goodsReceiptItems
          : await handleOpenGoodsReceipt(document);
      if (!items) {
        return;
      }

      const options = await loadGoodsReceiptFormOptions();
      setGoodsReceiptFormMode("edit");
      setEditingGoodsReceiptId(document.id);
      setGoodsReceiptForm(buildGoodsReceiptFormStateFromDocument(document, items, options));
      setIsGoodsReceiptDetailsOpen(false);
      setIsGoodsReceiptCreateOpen(true);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load the goods receipt edit form."),
      });
    } finally {
      setWorking(null);
    }
  }
  interface ParsedWarehouseQr {
  raw: string;
  documentNo?: string;
  materialCode?: string;
  quantity?: string;
  uom?: string;
  batchCode?: string;
  suNo?: string;
}

function parseWarehouseQr(value: string): ParsedWarehouseQr {
  const raw = value.trim();
  const parts = raw.split("|").map((part) => part.trim());

  // Your label QR format:
  // documentNo|materialCode|quantity|uom|batchCode|suNo
  if (parts.length >= 2) {
    return {
      raw,
      documentNo: parts[0] || undefined,
      materialCode: parts[1]?.toUpperCase() || undefined,
      quantity: parts[2] || undefined,
      uom: parts[3]?.toUpperCase() || undefined,
      batchCode: parts[4]?.toUpperCase() || undefined,
      suNo: parts[5]?.toUpperCase() || undefined,
    };
  }

  return {
    raw,
    materialCode: raw.toUpperCase(),
    suNo: raw.toUpperCase(),
    batchCode: raw.toUpperCase(),
  };
}
  function getDefaultGoodsReceiptBin(plantCode: string, warehouseCode: string): string {
    return (
      (goodsReceiptFormOptions?.bins ?? []).find(
        (bin) => bin.plant_code === plantCode && bin.warehouse_code === warehouseCode,
      )?.bin_code ?? ""
    );
  }

  function buildGoodsReceiptFormStateFromDocument(
    document: WarehouseDocumentPublic,
    items: WarehouseDocumentItemPublic[],
    options: GoodsReceiptFormOptionsPublic,
  ): GoodsReceiptFormState {
    const today = todayInputValue();
    const materialMap = new Map(options.materials.map((material) => [material.material_code, material]));
    const fallbackBin =
      options.bins.find(
        (bin) => bin.plant_code === document.plant_code && bin.warehouse_code === document.warehouse_code,
      )?.bin_code ?? "";

    return {
      purchase_order_id: "",
      document_no: document.document_no,
      posting_date: document.posting_date?.slice(0, 10) ?? today,
      document_date: document.document_date?.slice(0, 10) ?? document.posting_date?.slice(0, 10) ?? today,
      plant_code: document.plant_code ?? "",
      warehouse_code: document.warehouse_code ?? "",
      supplier_code: document.supplier_code ?? "",
      po_reference_no: document.external_reference_no ?? "",
      remarks: document.remarks ?? "",
      items: items.length > 0
        ? items.map((item, index) => {
            const matchedMaterial = materialMap.get(item.material_code);
            return {
              rowKey: `edit-${document.id}-${item.id}-${index + 1}`,
              po_item_id: "",
              material_code: item.material_code,
              material_name: item.material_name,
              material_description: matchedMaterial?.material_description ?? "",
              base_uom: matchedMaterial?.base_uom ?? item.uom,
              material_group: matchedMaterial?.material_group ?? "",
              is_batch_managed: item.is_batch_managed,
              is_serial_managed: item.is_serial_managed,
              batch_code: item.batch_code ?? "",
              su_no: item.su_no ?? "",
              from_bin_code: item.from_bin_code ?? fallbackBin,
              quantity: item.quantity,
              uom: item.uom,
              movement_code: item.movement_code ?? "WMSD-101",
              item_text: item.item_text ?? "",
            };
          })
        : [
            {
              ...createGoodsReceiptLine(`edit-${document.id}-line-1`),
              from_bin_code: fallbackBin,
            },
          ],
    };
  }

  async function loadGoodsReceiptFormOptions() {
    const options = await api.get<GoodsReceiptFormOptionsPublic>(
      "/warehouse/goods-receipts/form-options",
      { auth: true },
    );
    setGoodsReceiptFormOptions(options);
    return options;
  }

  function applyPurchaseOrderToGoodsReceiptForm(purchaseOrderId: string) {
    const purchaseOrder = goodsReceiptPurchaseOrderMap.get(purchaseOrderId);
    if (!purchaseOrder) {
      return;
    }

    const defaultBin = getDefaultGoodsReceiptBin(
      purchaseOrder.plant_code ?? "",
      purchaseOrder.warehouse_code ?? "",
    );
    const openItems = purchaseOrder.items.filter(
      (item) => !item.open_quantity || Number.parseFloat(item.open_quantity) > 0,
    );

    setGoodsReceiptForm((current) => ({
      ...current,
      purchase_order_id: purchaseOrder.id,
      document_date: purchaseOrder.po_date,
      plant_code: purchaseOrder.plant_code ?? current.plant_code,
      warehouse_code: purchaseOrder.warehouse_code ?? current.warehouse_code,
      supplier_code: purchaseOrder.supplier_code,
      po_reference_no: purchaseOrder.po_number,
      remarks: purchaseOrder.remarks ?? current.remarks,
      items: openItems.length
        ? openItems.map((item, index) => ({
            rowKey: `po-${purchaseOrder.id}-${item.id}-${index + 1}`,
            po_item_id: item.id,
            material_code: item.material_code,
            material_name: item.material_name,
            material_description: item.material_description ?? "",
            base_uom: item.base_uom,
            material_group: item.material_group ?? "",
            is_batch_managed: item.is_batch_managed,
            is_serial_managed: item.is_serial_managed,
            batch_code: "",
            su_no: "",
            from_bin_code: defaultBin,
            quantity: item.open_quantity && Number.parseFloat(item.open_quantity) > 0 ? item.open_quantity : item.quantity,
            uom: item.uom,
            movement_code: "WMSD-101",
            item_text: item.item_text ?? "",
          }))
        : current.items,
    }));
  }
function CameraQrModal({
  title,
  onResult,
  onClose,
}: {
  title: string;
  onResult: (value: string) => void;
  onClose: () => void;
}) {
  const readerId = `camera-reader-${useId().replace(/:/g, "-")}`;
  const scannerRef = useRef<CameraScanner | null>(null);
  const resolvedRef = useRef(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    let isDisposed = false;

    const startScanner = async () => {
      setCameraError(null);

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (isDisposed) {
          return;
        }

        const scanner = new Html5Qrcode(readerId, {
          verbose: false,
        }) as CameraScanner;
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 260, height: 260 },
            aspectRatio: 1,
          },
          async (decodedText) => {
            if (resolvedRef.current) {
              return;
            }
            resolvedRef.current = true;

            try {
              await scanner.stop();
            } catch {
              // Ignore stop errors during rapid unmount / rescan transitions.
            }

            try {
              await scanner.clear();
            } catch {
              // Ignore clear errors after a successful decode.
            }

            if (!isDisposed) {
              onResult(decodedText);
            }
          },
          () => {},
        );
      } catch (caught) {
        if (!isDisposed) {
          setCameraError(
            renderError(
              caught,
              "Unable to open the camera. Allow camera permission and use this page on localhost or HTTPS.",
            ),
          );
        }
      }
    };

    void startScanner();

    return () => {
      isDisposed = true;
      resolvedRef.current = true;

      const activeScanner = scannerRef.current;
      scannerRef.current = null;
      if (!activeScanner) {
        return;
      }

      void activeScanner
        .stop()
        .catch(() => {})
        .then(() => {
          try {
            activeScanner.clear();
          } catch {
            // Ignore clear errors while unmounting the modal.
          }
        });
    };
  }, [onResult, readerId]);

  return (
    <div className="camera-modal-backdrop">
      <div className="camera-modal">
        <div className="camera-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ghost-button" onClick={onClose}>
            Close
          </button>
        </div>

        <div id={readerId} />

        {cameraError ? (
          <div className="form-error">{cameraError}</div>
        ) : (
          <p className="muted-copy">Keep the QR label inside the camera box. The camera starts automatically.</p>
        )}
      </div>
    </div>
  );
}
  function updateGoodsReceiptForm<K extends keyof GoodsReceiptFormState>(key: K, value: GoodsReceiptFormState[K]) {
    setGoodsReceiptForm((current) => {
      if (key === "purchase_order_id") {
        const nextPurchaseOrderId = String(value);
        if (!nextPurchaseOrderId) {
          return {
            ...current,
            purchase_order_id: "",
          };
        }
        return current;
      }

      if (key === "plant_code") {
        const nextPlantCode = String(value);
        const nextWarehouse =
          (goodsReceiptFormOptions?.warehouses ?? []).find((warehouse) => warehouse.plant_code === nextPlantCode)
            ?.warehouse_code ?? "";
        return {
          ...current,
          purchase_order_id: "",
          plant_code: nextPlantCode,
          warehouse_code: nextWarehouse,
          items: current.items.map((item) => ({
            ...item,
            po_item_id: "",
            from_bin_code: "",
          })),
        };
      }

      if (key === "warehouse_code") {
        return {
          ...current,
          purchase_order_id: "",
          warehouse_code: String(value),
          items: current.items.map((item) => ({
            ...item,
            po_item_id: "",
            from_bin_code: "",
          })),
        };
      }

      if (key === "po_reference_no" || key === "supplier_code") {
        return {
          ...current,
          purchase_order_id: "",
          [key]: value,
          items: current.items.map((item) => ({
            ...item,
            po_item_id: "",
          })),
        };
      }

      return {
        ...current,
        [key]: value,
      };
    });
  }

  function updateGoodsReceiptLine(
    rowKey: string,
    field: keyof GoodsReceiptLineDraft,
    value: string | boolean,
  ) {
    setGoodsReceiptForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.rowKey !== rowKey) {
          return item;
        }

        const nextItem: GoodsReceiptLineDraft = {
          ...item,
          [field]: value,
        } as GoodsReceiptLineDraft;

        if (field === "material_code") {
          const normalizedCode = String(value).toUpperCase();
          nextItem.po_item_id = "";
          nextItem.material_code = normalizedCode;
          const matchedMaterial = goodsReceiptMaterialMap.get(normalizedCode);
          if (matchedMaterial) {
            nextItem.material_name = matchedMaterial.material_name;
            nextItem.material_description = matchedMaterial.material_description ?? "";
            nextItem.base_uom = matchedMaterial.base_uom;
            nextItem.material_group = matchedMaterial.material_group ?? "";
            nextItem.is_batch_managed = matchedMaterial.is_batch_managed;
            nextItem.is_serial_managed = matchedMaterial.is_serial_managed;
            if (!nextItem.uom) {
              nextItem.uom = matchedMaterial.base_uom;
            }
          }
        }

        if (field === "base_uom" && !nextItem.uom) {
          nextItem.uom = String(value).toUpperCase();
        }

        if (typeof value === "string") {
          if (field === "uom") {
            nextItem.uom = value.toUpperCase();
          } else if (field === "movement_code") {
            nextItem.movement_code = value.toUpperCase();
          } else if (field === "batch_code") {
            nextItem.batch_code = value.toUpperCase();
          } else if (field === "su_no") {
            nextItem.su_no = value.toUpperCase();
          } else if (field === "from_bin_code") {
            nextItem.from_bin_code = value.toUpperCase();
          } else if (field === "material_group") {
            nextItem.material_group = value.toUpperCase();
          }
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

  function removeGoodsReceiptLine(rowKey: string) {
    setGoodsReceiptForm((current) => ({
      ...current,
      items:
        current.items.length > 1
          ? current.items.filter((item) => item.rowKey !== rowKey)
          : current.items,
    }));
  }

  function buildGoodsReceiptPayload(): GoodsReceiptCreateRequest | null {
    if (!goodsReceiptForm.plant_code || !goodsReceiptForm.warehouse_code || !goodsReceiptForm.supplier_code) {
      setFlash({
        type: "error",
        text: "Plant, warehouse, and supplier are required for the goods receipt.",
      });
      return null;
    }

    if (!goodsReceiptForm.items.some((item) => item.material_code.trim() && item.quantity.trim())) {
      setFlash({
        type: "error",
        text: "Add at least one GR line with material code and quantity.",
      });
      return null;
    }

    return {
      document_no: goodsReceiptForm.document_no.trim() || null,
      posting_date: goodsReceiptForm.posting_date,
      document_date: goodsReceiptForm.document_date || null,
      plant_code: goodsReceiptForm.plant_code,
      warehouse_code: goodsReceiptForm.warehouse_code,
      supplier_code: goodsReceiptForm.supplier_code,
      po_reference_no: goodsReceiptForm.po_reference_no.trim() || null,
      remarks: goodsReceiptForm.remarks.trim() || null,
      items: goodsReceiptForm.items
        .filter((item) => item.material_code.trim() && item.quantity.trim())
        .map((item) => ({
          po_item_id: item.po_item_id || null,
          material_code: item.material_code.trim().toUpperCase(),
          material_name: item.material_name.trim() || null,
          material_description: item.material_description.trim() || null,
          base_uom: item.base_uom.trim().toUpperCase() || null,
          material_group: item.material_group.trim().toUpperCase() || null,
          is_batch_managed: item.is_batch_managed,
          is_serial_managed: item.is_serial_managed,
          batch_code: item.batch_code.trim().toUpperCase() || null,
          su_no: item.su_no.trim().toUpperCase() || null,
          from_bin_code: item.from_bin_code.trim().toUpperCase() || null,
          quantity: item.quantity,
          uom: item.uom.trim().toUpperCase(),
          movement_code: item.movement_code.trim().toUpperCase() || "WMSD-101",
          item_text: item.item_text.trim() || null,
        })),
    };
  }

  async function handleSaveGoodsReceipt() {
    const payload = buildGoodsReceiptPayload();
    if (!payload) {
      return;
    }

    const isEditing = goodsReceiptFormMode === "edit" && editingGoodsReceiptId;
    setWorking(isEditing ? "goods-receipt-update" : "goods-receipt-create");
    setFlash(null);

    try {
      const saved = isEditing
        ? await api.put<WarehouseDocumentPublic>(
            `/warehouse/goods-receipts/${editingGoodsReceiptId}`,
            payload,
            { auth: true },
          )
        : await api.post<WarehouseDocumentPublic>(
            "/warehouse/goods-receipts",
            payload,
            { auth: true },
          );
      await loadLabelData();
      const refreshed = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/goods-receipts/${saved.id}/items`,
        { auth: true },
      );
      setSelectedGoodsReceipt(saved);
      setGoodsReceiptItems(refreshed);
      setSelectedGoodsReceiptItem(refreshed[0] ?? null);
      setFlash({
        type: "success",
        text: isEditing
          ? `${saved.document_no} updated successfully.`
          : `${saved.document_no} created successfully.`,
      });
      closeGoodsReceiptFormModal();
      if (isEditing) {
        setIsGoodsReceiptDetailsOpen(true);
      }
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(
          caught,
          isEditing ? "Unable to update the goods receipt." : "Unable to create the goods receipt.",
        ),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleDownloadGoodsReceiptTemplate() {
    setWorking("goods-receipt-template");
    setFlash(null);

    try {
      const blob = await api.download("/warehouse/goods-receipts/import-template", { auth: true });
      downloadBlob(blob, "goods_receipt_import_template.xlsx");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to download the GR import template."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleImportGoodsReceipts() {
    if (!goodsReceiptImportFile) {
      setFlash({
        type: "error",
        text: "Choose an Excel file before importing GR data.",
      });
      return;
    }

    setWorking("goods-receipt-import");
    setFlash(null);
    setGoodsReceiptImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", goodsReceiptImportFile);

      const result = await api.post<ImportResult>(
        "/warehouse/goods-receipts/import",
        formData,
        { auth: true },
      );

      setGoodsReceiptImportResult(result);
      setGoodsReceiptImportFile(null);
      setGoodsReceiptImportInputKey((value) => value + 1);

      if (result.summary.success_count > 0) {
        const failedSuffix =
          result.summary.failed_count > 0
            ? ` ${result.summary.failed_count} row(s) failed validation.`
            : "";
        setFlash({
          type: "success",
          text: `Imported ${result.summary.success_count} GR row(s).${failedSuffix}`,
        });
        await loadLabelData();
        return;
      }

      setFlash({
        type: "error",
        text: "No GR rows were imported. Review the validation errors below.",
      });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to import the GR Excel file."),
      });
    } finally {
      setWorking(null);
    }
  }

  function openLabelPreview() {
    if (!printTarget) {
      return;
    }

    setLabelPreviewStamp(new Date().toISOString());
    setIsLabelPreviewOpen(true);
  }

  function closeLabelPreview() {
    setIsLabelPreviewOpen(false);
  }

  async function loadTaskData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.tasks.view"])) {
      return;
    }

    await api.post<WarehouseTaskPublic[]>("/warehouse/putaway/tasks/sync?limit=500", {}, { auth: true });

    const [orderDocs, reservationDocs, taskRows] = await Promise.all([
      api.get<WarehouseDocumentPublic[]>("/warehouse/issues/orders?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/issues/reservations?limit=100", { auth: true }),
      api.get<WarehouseTaskPublic[]>("/warehouse/tasks?limit=200", { auth: true }),
    ]);

    setIssueOrders(orderDocs);
    setIssueReservations(reservationDocs);
    setTasks(taskRows);
    setSelectedIssueDocument((current) => current ?? orderDocs[0] ?? reservationDocs[0] ?? null);
    setSelectedTask((current) => {
      if (!taskRows.length) {
        return null;
      }

      if (!current) {
        return taskRows[0];
      }

      return taskRows.find((task) => task.id === current.id) ?? taskRows[0];
    });
  }

  async function loadInventoryData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.inventory.view"])) {
      return;
    }

    const [quants, bins] = await Promise.all([
      api.get<InventoryQuantPublic[]>("/warehouse/inventory/quants?limit=200", { auth: true }),
      api.get<EmptyBinPublic[]>("/warehouse/inventory/empty-bins?limit=200", { auth: true }),
    ]);

    setInventoryQuants(quants);
    setEmptyBins(bins);
  }

  async function loadPhysicalData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.physical_inventory.view"])) {
      return;
    }

    const docs = await api.get<PhysicalInventoryDocumentPublic[]>(
      "/warehouse/inventory-count/documents?limit=100",
      { auth: true },
    );

    setPhysicalDocs(docs);
    const nextDoc = selectedPhysicalDoc ?? docs[0] ?? null;
    setSelectedPhysicalDoc(nextDoc);

    if (nextDoc) {
      const items = await api.get<PhysicalInventoryItemPublic[]>(
        `/warehouse/inventory-count/documents/${nextDoc.id}/items`,
        { auth: true },
      );
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      if (items[0]) {
        setCountedQty(items[0].counted_qty ?? items[0].book_qty);
      }
    }
  }

  async function loadTransferData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.tasks.view"])) {
      return;
    }

    const [orders, reservations, suppliers, bins, plants] = await Promise.all([
      api.get<WarehouseDocumentPublic[]>("/warehouse/returns/orders?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/returns/reservations?limit=100", {
        auth: true,
      }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/supplier-returns?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/transfers/bin-to-bin?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/transfers/plant-to-plant?limit=100", {
        auth: true,
      }),
    ]);

    setReturnOrders(orders);
    setReturnReservations(reservations);
    setSupplierReturns(suppliers);
    setBinTransfers(bins);
    setPlantTransfers(plants);

    const nextBinTransfer =
      bins.find((document) => document.id === selectedBinTransfer?.id) ??
      bins[0] ??
      null;
    const nextPlantTransfer =
      plants.find((document) => document.id === selectedPlantTransfer?.id) ??
      plants[0] ??
      null;

    setSelectedBinTransfer(nextBinTransfer);
    setSelectedPlantTransfer(nextPlantTransfer);

    const [binItems, plantItems] = await Promise.all([
      nextBinTransfer
        ? api.get<WarehouseDocumentItemPublic[]>(
            `/warehouse/transfers/bin-to-bin/${nextBinTransfer.id}/items`,
            { auth: true },
          )
        : Promise.resolve([]),
      nextPlantTransfer
        ? api.get<WarehouseDocumentItemPublic[]>(
            `/warehouse/transfers/plant-to-plant/${nextPlantTransfer.id}/items`,
            { auth: true },
          )
        : Promise.resolve([]),
    ]);

    setSelectedBinTransferItems(binItems);
    setSelectedPlantTransferItems(plantItems);
  }

  function selectBinTransferSource(quant: InventoryQuantPublic) {
    setSelectedBinTransferQuantId(quant.id);
    setBinTransferMaterialQuery(quant.material_code);
    setBinTransferFromBinCode(quant.bin_code ?? "");
    setBinTransferToBinCode("");
    setBinTransferReferenceNo("");
    setBinTransferRemarks("");
    setBinTransferFeedback(null);
  }

  function handleSelectTransferMaterial() {
    if (!transferSourceCandidates.length) {
      setBinTransferFeedback({
        type: "error",
        text: "No stock position matches the entered material or bin search.",
      });
      return;
    }

    selectBinTransferSource(transferSourceCandidates[0]);
  }

  async function handleOpenBinTransferDocument(document: WarehouseDocumentPublic) {
    setWorking(`bin-transfer-${document.id}`);
    setBinTransferFeedback(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/transfers/bin-to-bin/${document.id}/items`,
        { auth: true },
      );
    setSelectedBinTransfer(document);
    setSelectedBinTransferItems(items);
  } catch (caught) {
    setBinTransferFeedback({
      type: "error",
        text: renderError(caught, "Unable to load the bin transfer document."),
      });
    } finally {
      setWorking(null);
    }
  }

function handleBinTransferMaterialScan(scannedValue: string) {
  const parsed = parseWarehouseQr(scannedValue);
  const normalizedRaw = parsed.raw.toUpperCase();

  const matchedLabel = labels.find(
    (label) => label.label_no.toUpperCase() === normalizedRaw,
  );

  const materialCode = matchedLabel?.material_code ?? parsed.materialCode;
  const batchCode = matchedLabel?.batch_code ?? parsed.batchCode;
  const suNo = matchedLabel?.su_no ?? parsed.suNo;
  const scannedQty = matchedLabel?.quantity ?? parsed.quantity;

  const matchingQuants = inventoryQuants.filter((quant) => {
    if (Number.parseFloat(quant.available_qty) <= 0) {
      return false;
    }

    const materialMatches =
      materialCode &&
      quant.material_code.toUpperCase() === materialCode.toUpperCase();

    const suMatches =
      suNo &&
      quant.su_no &&
      quant.su_no.toUpperCase() === suNo.toUpperCase();

    const batchMatches =
      batchCode &&
      quant.batch_code &&
      quant.batch_code.toUpperCase() === batchCode.toUpperCase();

    const rawMatches =
      quant.material_code.toUpperCase() === normalizedRaw ||
      quant.su_no?.toUpperCase() === normalizedRaw ||
      quant.batch_code?.toUpperCase() === normalizedRaw;

    if (!materialMatches && !suMatches && !batchMatches && !rawMatches) {
      return false;
    }

    if (materialCode && quant.material_code.toUpperCase() !== materialCode.toUpperCase()) {
      return false;
    }

    if (suNo && quant.su_no?.toUpperCase() !== suNo.toUpperCase()) {
      return false;
    }

    if (batchCode && quant.batch_code?.toUpperCase() !== batchCode.toUpperCase()) {
      return false;
    }

    return true;
  });

  if (!matchingQuants.length) {
    setBinTransferMaterialQuery(materialCode ?? normalizedRaw);
    setBinTransferFeedback({
      type: "error",
      text: "No available stock found for this scanned material / label / SU.",
    });
    return;
  }

  if (matchingQuants.length > 1) {
    setBinTransferMaterialQuery(materialCode ?? normalizedRaw);
    setBinTransferFeedback({
      type: "error",
      text: "Multiple stock positions found. Select the exact source stock card.",
    });
    return;
  }

  const selectedQuant = matchingQuants[0];
  selectBinTransferSource(selectedQuant);

  const availableQty = Number.parseFloat(selectedQuant.available_qty);
  const parsedScanQty = scannedQty ? Number.parseFloat(scannedQty) : availableQty;

  setBinTransferQuantity(
    Number.isFinite(parsedScanQty) && parsedScanQty > 0
      ? String(Math.min(parsedScanQty, availableQty))
      : selectedQuant.available_qty,
  );

  setBinTransferFeedback({
    type: "success",
    text: `${selectedQuant.material_code} scanned from source bin ${selectedQuant.bin_code ?? "-"}. Now scan destination bin.`,
  });
}

function handleBinTransferBinScan(scannedValue: string) {
  if (!selectedBinTransferQuant) {
    setBinTransferFeedback({
      type: "error",
      text: "Scan/select material first, then scan destination bin.",
    });
    return;
  }

  const normalizedBinCode = scannedValue.trim().toUpperCase();

  if (!normalizedBinCode) {
    setBinTransferFeedback({
      type: "error",
      text: "Destination bin code is required.",
    });
    return;
  }

  if (normalizedBinCode === selectedBinTransferQuant.bin_code?.toUpperCase()) {
    setBinTransferFeedback({
      type: "error",
      text: "Source bin and destination bin cannot be the same.",
    });
    return;
  }

  const knownDestinationBin = knownTransferBins.get(normalizedBinCode) ?? null;

  if (
    knownDestinationBin &&
    selectedBinTransferQuant.plant_code &&
    knownDestinationBin.plant_code !== selectedBinTransferQuant.plant_code
  ) {
    setBinTransferFeedback({
      type: "error",
      text: "Bin-to-bin transfer must remain within the same plant.",
    });
    return;
  }

  if (
    knownDestinationBin &&
    selectedBinTransferQuant.warehouse_code &&
    knownDestinationBin.warehouse_code !== selectedBinTransferQuant.warehouse_code
  ) {
    setBinTransferFeedback({
      type: "error",
      text: "Bin-to-bin transfer must remain within the same warehouse.",
    });
    return;
  }

  setBinTransferToBinCode(normalizedBinCode);
  setBinTransferFeedback({
    type: "success",
    text: `Destination bin ${normalizedBinCode} scanned. Now click Transfer.`,
  });
}

  async function handleSubmitBinTransfer() {
    if (!selectedBinTransferQuant) {
      setBinTransferFeedback({
        type: "error",
        text: "Scan or select a source material before creating the transfer.",
      });
      return;
    }

    const normalizedQuantity = binTransferQuantity.trim();
    const normalizedFromBin = binTransferFromBinCode.trim().toUpperCase();
    const normalizedToBin = binTransferToBinCode.trim().toUpperCase();
    const parsedQuantity = Number.parseFloat(normalizedQuantity);
    const availableQuantity = Number.parseFloat(selectedBinTransferQuant.available_qty);

    if (!normalizedQuantity || Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
      setBinTransferFeedback({
        type: "error",
        text: "Enter a valid transfer quantity greater than zero.",
      });
      return;
    }

    if (Number.isFinite(availableQuantity) && parsedQuantity > availableQuantity) {
      setBinTransferFeedback({
        type: "error",
        text: "Transfer quantity cannot be greater than available quantity.",
      });
      return;
    }

    if (!normalizedFromBin) {
      setBinTransferFeedback({
        type: "error",
        text: "Source bin is required.",
      });
      return;
    }

    if (!normalizedToBin) {
      setBinTransferFeedback({
        type: "error",
        text: "Destination bin is required. Scan or enter the destination bin code.",
      });
      return;
    }

    if (normalizedFromBin === normalizedToBin) {
      setBinTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    const knownDestinationBin = knownTransferBins.get(normalizedToBin) ?? null;
    if (
      knownDestinationBin &&
      selectedBinTransferQuant.plant_code &&
      knownDestinationBin.plant_code !== selectedBinTransferQuant.plant_code
    ) {
      setBinTransferFeedback({
        type: "error",
        text: "Bin-to-bin transfer must remain within the same plant.",
      });
      return;
    }

    if (
      knownDestinationBin &&
      selectedBinTransferQuant.warehouse_code &&
      knownDestinationBin.warehouse_code !== selectedBinTransferQuant.warehouse_code
    ) {
      setBinTransferFeedback({
        type: "error",
        text: "Bin-to-bin transfer must remain within the same warehouse.",
      });
      return;
    }

    setWorking("submit-bin-transfer");
    setBinTransferFeedback(null);

    try {
      const createPayload: BinTransferCreateRequest = {
        warehouse_code: selectedBinTransferQuant.warehouse_code ?? undefined,
        movement_code: "WMSD-311",
        external_reference_no: binTransferReferenceNo.trim() || undefined,
        remarks: binTransferRemarks.trim() || undefined,
        items: [
          {
            material_code: selectedBinTransferQuant.material_code,
            quantity: normalizedQuantity,
            uom: selectedBinTransferQuant.uom,
            from_bin_code: normalizedFromBin,
            to_bin_code: normalizedToBin,
            batch_code: selectedBinTransferQuant.batch_code ?? undefined,
            su_no: selectedBinTransferQuant.su_no ?? undefined,
            item_text: `Transfer ${selectedBinTransferQuant.material_code} from ${normalizedFromBin} to ${normalizedToBin}`,
          },
        ],
      };

      const created = await api.post<WarehouseDocumentPublic>(
        "/warehouse/transfers/bin-to-bin",
        createPayload,
        { auth: true },
      );

      const confirmPayload: BinTransferConfirmRequest = {
        remarks:
          binTransferRemarks.trim() ||
          `Bin transfer posted from ${normalizedFromBin} to ${normalizedToBin}`,
      };

      const confirmed = await api.post<WarehouseDocumentPublic>(
        `/warehouse/transfers/bin-to-bin/${created.id}/confirm`,
        confirmPayload,
        { auth: true },
      );

      const [items] = await Promise.all([
        api.get<WarehouseDocumentItemPublic[]>(
          `/warehouse/transfers/bin-to-bin/${confirmed.id}/items`,
          { auth: true },
        ),
        loadTransferData(),
        loadInventoryData(),
      ]);

      setSelectedBinTransfer(confirmed);
      setSelectedBinTransferItems(items);
      setSelectedBinTransferQuantId("");
      setBinTransferMaterialQuery("");
      setBinTransferQuantity("");
      setBinTransferFromBinCode("");
      setBinTransferToBinCode("");
      setBinTransferReferenceNo("");
      setBinTransferRemarks("");
      setBinTransferFeedback({
        type: "success",
        text: `${confirmed.document_no} posted successfully. Stock moved from ${normalizedFromBin} to ${normalizedToBin}.`,
      });
    } catch (caught) {
      setBinTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to submit the bin transfer."),
      });
    } finally {
      setWorking(null);
    }
  }

  function selectPlantTransferSource(quant: InventoryQuantPublic) {
    setSelectedPlantTransferQuantId(quant.id);
    setPlantTransferMaterialQuery(quant.material_code);
    setPlantTransferFromBinCode(quant.bin_code ?? "");
    setPlantTransferToBinCode("");
    setPlantTransferReferenceNo("");
    setPlantTransferRemarks("");
    setPlantTransferFeedback(null);
  }

  function handleSelectPlantTransferMaterial() {
    if (!plantTransferSourceCandidates.length) {
      setPlantTransferFeedback({
        type: "error",
        text: "No stock position matches the entered material or bin search.",
      });
      return;
    }

    selectPlantTransferSource(plantTransferSourceCandidates[0]);
  }

  async function handleOpenPlantTransferDocument(document: WarehouseDocumentPublic) {
    setWorking(`plant-transfer-${document.id}`);
    setPlantTransferFeedback(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/transfers/plant-to-plant/${document.id}/items`,
        { auth: true },
      );
      setSelectedPlantTransfer(document);
      setSelectedPlantTransferItems(items);
    } catch (caught) {
      setPlantTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to load the plant transfer document."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSubmitPlantTransfer() {
    if (!selectedPlantTransferQuant) {
      setPlantTransferFeedback({
        type: "error",
        text: "Select a source stock position before creating the transfer.",
      });
      return;
    }

    const normalizedQuantity = plantTransferQuantity.trim();
    const normalizedFromBin = plantTransferFromBinCode.trim().toUpperCase();
    const normalizedToBin = plantTransferToBinCode.trim().toUpperCase();
    const parsedQuantity = Number.parseFloat(normalizedQuantity);

    if (!normalizedQuantity || Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
      setPlantTransferFeedback({
        type: "error",
        text: "Enter a valid transfer quantity greater than zero.",
      });
      return;
    }

    if (!normalizedFromBin) {
      setPlantTransferFeedback({
        type: "error",
        text: "Source bin is required.",
      });
      return;
    }

    if (!normalizedToBin) {
      setPlantTransferFeedback({
        type: "error",
        text: "Destination bin is required.",
      });
      return;
    }

    if (normalizedFromBin === normalizedToBin) {
      setPlantTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    const knownDestinationBin = knownTransferBins.get(normalizedToBin) ?? null;
    if (
      knownDestinationBin &&
      selectedPlantTransferQuant.plant_code &&
      knownDestinationBin.plant_code === selectedPlantTransferQuant.plant_code
    ) {
      setPlantTransferFeedback({
        type: "error",
        text: "Plant-to-plant transfer must move stock to a different plant.",
      });
      return;
    }

    setWorking("submit-plant-transfer");
    setPlantTransferFeedback(null);

    try {
      const createPayload: PlantTransferCreateRequest = {
        source_warehouse_code: selectedPlantTransferQuant.warehouse_code ?? undefined,
        destination_warehouse_code: knownDestinationBin?.warehouse_code ?? undefined,
        movement_code: "WMSD-351",
        external_reference_no: plantTransferReferenceNo.trim() || undefined,
        remarks: plantTransferRemarks.trim() || undefined,
        items: [
          {
            material_code: selectedPlantTransferQuant.material_code,
            quantity: normalizedQuantity,
            uom: selectedPlantTransferQuant.uom,
            from_bin_code: normalizedFromBin,
            to_bin_code: normalizedToBin,
            batch_code: selectedPlantTransferQuant.batch_code ?? undefined,
            su_no: selectedPlantTransferQuant.su_no ?? undefined,
            item_text:
              `Transfer ${selectedPlantTransferQuant.material_code} from ${normalizedFromBin} to ${normalizedToBin}`,
          },
        ],
      };

      const created = await api.post<WarehouseDocumentPublic>(
        "/warehouse/transfers/plant-to-plant",
        createPayload,
        { auth: true },
      );

      const confirmPayload: PlantTransferConfirmRequest = {
        remarks:
          plantTransferRemarks.trim() ||
          `Plant transfer posted from ${selectedPlantTransferQuant.plant_code ?? normalizedFromBin} to ${knownDestinationBin?.plant_code ?? normalizedToBin}`,
      };

      const confirmed = await api.post<WarehouseDocumentPublic>(
        `/warehouse/transfers/plant-to-plant/${created.id}/confirm`,
        confirmPayload,
        { auth: true },
      );

      const [items] = await Promise.all([
        api.get<WarehouseDocumentItemPublic[]>(
          `/warehouse/transfers/plant-to-plant/${confirmed.id}/items`,
          { auth: true },
        ),
        loadTransferData(),
        loadInventoryData(),
      ]);

      setSelectedPlantTransfer(confirmed);
      setSelectedPlantTransferItems(items);
      setPlantTransferQuantity("");
      setPlantTransferToBinCode("");
      setPlantTransferReferenceNo("");
      setPlantTransferRemarks("");
      setPlantTransferFeedback({
        type: "success",
        text:
          `${confirmed.document_no} posted successfully. Stock moved from ${normalizedFromBin} ` +
          `to ${normalizedToBin}${knownDestinationBin?.plant_code ? ` in ${knownDestinationBin.plant_code}` : ""}.`,
      });
    } catch (caught) {
      setPlantTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to submit the plant transfer."),
      });
    } finally {
      setWorking(null);
    }
  }

  function focusTask(task: WarehouseTaskPublic) {
    setSelectedTask(task);
    setPutawayFeedback(null);
  }

  function openPutawayTaskPage(task: WarehouseTaskPublic) {
    focusTask(task);
    openWorkspacePage("putaway", { putawayStage: "detail" });
  }

  function applyTaskUpdate(nextTask: WarehouseTaskPublic) {
    setTasks((current) =>
      current.map((task) => (task.id === nextTask.id ? nextTask : task)),
    );
    setSelectedTask((current) => (current?.id === nextTask.id ? nextTask : current));
  }

  function selectPutawayBin(bin: EmptyBinPublic, feedbackText?: string) {
    setPutawayDestinationBinId(bin.bin_id);
    setPutawayDestinationBinCode(bin.bin_code);
    setPutawayDestinationBinInput(bin.bin_code);
    if (feedbackText) {
      setPutawayFeedback({
        type: "success",
        text: feedbackText,
      });
    }
  }

  async function handleValidatePutawayMaterialScan(candidateValue?: string) {
    if (!activePutawayTask) {
      return;
    }

    const normalizedValue = (candidateValue ?? putawayMaterialScanInput).trim();
    if (!normalizedValue) {
      setPutawayFeedback({
        type: "error",
        text: activePutawayTask.is_serial_managed
          ? "Scan or enter a serial QR value first."
          : "Scan material QR from the physical label first.",
      });
      return;
    }

    if (!canScanTasks) {
      setPutawayFeedback({
        type: "error",
        text: "This user does not have `warehouse_ops.tasks.scan` permission.",
      });
      return;
    }

    setWorking("scan-putaway-material");
    setPutawayFeedback(null);

    try {
      const response = await api.post<WarehouseTaskScanResponse>(
        `/warehouse/tasks/${activePutawayTask.id}/scan`,
        {
          scan_type: activePutawayTask.is_serial_managed ? "SERIAL_QR" : "MATERIAL_QR",
          scan_value: normalizedValue,
        },
        { auth: true },
      );

      if (!response.valid) {
        throw new Error(response.message || "The scanned material QR is not valid.");
      }

      applyTaskUpdate(response.task);
      setPutawayMaterialScanInput("");
      setPutawayFeedback({
        type: "success",
        text: response.task.is_serial_managed
          ? `${response.message} Serial scans: ${response.task.valid_serial_scan_count}/${response.task.required_scan_count ?? 0}.`
          : response.message,
      });
    } catch (caught) {
      setPutawayFeedback({
        type: "error",
        text: renderError(caught, "Unable to validate the material QR."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleValidatePutawayBin(candidateCode?: string) {
    if (!activePutawayTask) {
      return;
    }

    const normalizedCode = (candidateCode ?? putawayDestinationBinInput).trim().toUpperCase();
    if (!normalizedCode) {
      setPutawayFeedback({ type: "error", text: "Enter or scan a destination bin code first." });
      return;
    }

    const knownBin = emptyBins.find((bin) => bin.bin_code === normalizedCode);
    if (!canScanTasks) {
      if (knownBin) {
        selectPutawayBin(
          knownBin,
          `${knownBin.bin_code} selected for PutAway in ${knownBin.storage_type_name}.`,
        );
        return;
      }

      setPutawayFeedback({
        type: "error",
        text: "This bin is not in the suggested list. Use a listed bin or enable task scan permission.",
      });
      return;
    }

    setWorking("scan-putaway-bin");
    setPutawayFeedback(null);

    try {
      const response = await api.post<WarehouseTaskScanResponse>(
        `/warehouse/tasks/${activePutawayTask.id}/scan`,
        {
          scan_type: "BIN",
          scan_value: normalizedCode,
        },
        { auth: true },
      );

      if (!response.valid || response.matched_entity?.type !== "bin" || !response.matched_entity.id) {
        throw new Error(response.message || "The scanned bin code is not valid.");
      }

      applyTaskUpdate(response.task);
      const matchedBin =
        emptyBins.find((bin) => bin.bin_id === response.matched_entity?.id) ??
        emptyBins.find((bin) => bin.bin_code === (response.matched_entity?.code ?? normalizedCode)) ??
        knownBin ??
        null;

      if (matchedBin) {
        selectPutawayBin(
          matchedBin,
          `${response.matched_entity.code ?? normalizedCode} validated for PutAway.`,
        );
      } else {
        setPutawayDestinationBinId(response.matched_entity.id);
        setPutawayDestinationBinCode(response.matched_entity.code ?? normalizedCode);
        setPutawayDestinationBinInput(response.matched_entity.code ?? normalizedCode);
        setPutawayFeedback({
          type: "success",
          text: `${response.matched_entity.code ?? normalizedCode} validated for PutAway.`,
        });
      }
    } catch (caught) {
      setPutawayFeedback({
        type: "error",
        text: renderError(caught, "Unable to validate the destination bin."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleOpenGoodsReceipt(document: WarehouseDocumentPublic) {
    setWorking(`goods-receipt-${document.id}`);
    setFlash(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/goods-receipts/${document.id}/items`,
        { auth: true },
      );
      setSelectedGoodsReceipt(document);
      setGoodsReceiptItems(items);
      setSelectedGoodsReceiptItem(items[0] ?? null);
      return items;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load goods receipt items."),
      });
      return null;
    } finally {
      setWorking(null);
    }
  }

  async function openLabelPrintForDocument(document: WarehouseDocumentPublic) {
    const loadedItems = await handleOpenGoodsReceipt(document);
    if (!loadedItems) {
      return false;
    }
    openWorkspacePage("label-print");
    return true;
  }

  function openLabelPrintForItem(item: WarehouseDocumentItemPublic) {
    setSelectedGoodsReceiptItem(item);
    openWorkspacePage("label-print");
  }

  async function handlePrintLabels() {
    const documentId = selectedGoodsReceiptItem?.document_id ?? selectedPrintItem?.document_id;
    const itemId = selectedGoodsReceiptItem?.id ?? selectedPrintItem?.item_id;

    if (!documentId || !itemId) {
      return false;
    }

    setWorking("print-labels");
    setFlash(null);

    try {
      await api.post(
        "/warehouse/labels/print",
        {
          document_id: documentId,
          item_ids: [itemId],
          copies: printCopies,
          printer_name: printerName.trim() || null,
        },
        { auth: true },
      );
      setFlash({
        type: "success",
        text: "Labels queued for printing. PutAway remains available for this GR line.",
      });
      await Promise.all([loadLabelData(), loadTaskData()]);
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to print labels."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handlePrintPreviewAction() {
    const isQueued = await handlePrintLabels();
    if (!isQueued) {
      return;
    }

    window.print();
    setIsLabelPreviewOpen(false);
  }

  async function handleReprintLabel() {
    if (!selectedLabel) {
      return;
    }

    setWorking("reprint-label");
    setFlash(null);

    try {
      await api.post(
        "/warehouse/labels/reprint",
        {
          label_no: selectedLabel.label_no,
          reason: reprintReason.trim(),
          copies: reprintCopies,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Reprint request submitted." });
      await loadLabelData();
      setReprintReason("");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to reprint the label."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateTasks() {
    if (!selectedIssueDocument) {
      return;
    }

    setWorking("create-tasks");
    setFlash(null);

    try {
      await api.post(
        `/warehouse/issues/${selectedIssueDocument.id}/tasks`,
        {
          assigned_to_user_id: auth.user?.id ?? null,
          priority: taskPriority,
          due_at: taskDueAt ? new Date(taskDueAt).toISOString() : null,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Issue tasks created." });
      await loadTaskData();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to create issue tasks."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmPutawayTask() {
    if (!activePutawayTask) {
      return;
    }

    const normalizedQty = Number(putawayConfirmQty);
    setWorking("confirm-putaway");
    setFlash(null);
    setPutawayFeedback(null);

    try {
      if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
        throw new Error(
          activePutawayTask.is_serial_managed
            ? "Scan one or more serial QR codes before confirming PutAway."
            : "Enter a valid PutAway quantity.",
        );
      }

      if (!putawayDestinationBinId) {
        throw new Error("Select or scan the destination bin before confirming PutAway.");
      }

      await api.post(
        `/warehouse/putaway/tasks/${activePutawayTask.id}/confirm`,
        {
          destination_bin_id: putawayDestinationBinId,
          storage_unit_id: activePutawayTask.storage_unit_id,
          confirmed_qty: normalizedQty,
        },
        { auth: true },
      );

      setFlash({ type: "success", text: "PutAway confirmed." });
      await Promise.all([loadTaskData(), loadInventoryData()]);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to confirm PutAway."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmIssueTask() {
    if (!activeIssueTask) {
      return;
    }

    setWorking("confirm-issue");
    setFlash(null);

    try {
      if (!activeIssueTask.from_bin_id) {
        throw new Error("This issue task does not have a source bin assigned yet.");
      }

      await api.post(
        `/warehouse/tasks/${activeIssueTask.id}/confirm-pick`,
        {
          source_bin_id: activeIssueTask.from_bin_id,
          storage_unit_id: issueStorageUnitId.trim() || null,
          confirmed_qty: Number(issueConfirmQty),
        },
        { auth: true },
      );

      setFlash({ type: "success", text: "Issue task confirmed." });
      await loadTaskData();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to confirm the issue task."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleOpenPhysicalDoc(document: PhysicalInventoryDocumentPublic) {
    setWorking(`pi-doc-${document.id}`);
    setFlash(null);

    try {
      const items = await api.get<PhysicalInventoryItemPublic[]>(
        `/warehouse/inventory-count/documents/${document.id}/items`,
        { auth: true },
      );
      setSelectedPhysicalDoc(document);
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      setCountedQty(items[0]?.counted_qty ?? items[0]?.book_qty ?? "");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load inventory count items."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleGeneratePiItems() {
    if (!selectedPhysicalDoc) {
      return;
    }

    setWorking("generate-pi-items");
    setFlash(null);

    try {
      const items = await api.post<PhysicalInventoryItemPublic[]>(
        `/warehouse/inventory-count/documents/${selectedPhysicalDoc.id}/generate-items`,
        undefined,
        { auth: true },
      );
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      setFlash({ type: "success", text: "Inventory count items generated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to generate inventory count items."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCountItem() {
    if (!selectedPhysicalItem) {
      return;
    }

    setWorking("count-pi-item");
    setFlash(null);

    try {
      await api.post(
        `/warehouse/inventory-count/items/${selectedPhysicalItem.id}/count`,
        {
          counted_qty: Number(countedQty),
          remarks: countRemarks.trim() || null,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Count captured." });
      if (selectedPhysicalDoc) {
        await handleOpenPhysicalDoc(selectedPhysicalDoc);
      }
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to count the inventory item."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleVerifyItem() {
    if (!selectedPhysicalItem) {
      return;
    }

    setWorking("verify-pi-item");
    setFlash(null);

    try {
      await api.post(
        `/warehouse/inventory-count/items/${selectedPhysicalItem.id}/verify`,
        {
          remarks: verifyRemarks.trim() || null,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Inventory item verified." });
      if (selectedPhysicalDoc) {
        await handleOpenPhysicalDoc(selectedPhysicalDoc);
      }
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to verify the inventory item."),
      });
    } finally {
      setWorking(null);
    }
  }

  function handleSelectPhysicalItem(item: PhysicalInventoryItemPublic) {
    setSelectedPhysicalItem(item);
    setCountedQty(item.counted_qty ?? item.book_qty);
    setCountRemarks(item.remarks ?? "");
    setVerifyRemarks(item.remarks ?? "");
  }

  const printTarget = useMemo<LabelPrintTarget | null>(() => {
    const previewMoment = labelPreviewStamp ?? new Date().toISOString();

    if (selectedGoodsReceiptItem) {
      const documentNo = selectedGoodsReceipt?.document_no ?? selectedGoodsReceiptItem.document_no ?? "-";
      const poNumber =
        selectedGoodsReceipt?.external_reference_no
        ?? readMetaText(selectedGoodsReceipt?.meta_json, "po_number")
        ?? "-";
      const requestedBy =
        readMetaText(selectedGoodsReceipt?.meta_json, "requested_by")
        ?? auth.user?.full_name
        ?? "-";
      const supplierCode = selectedGoodsReceipt?.supplier_code ?? readMetaText(selectedGoodsReceipt?.meta_json, "supplier_code") ?? "-";
      const supplierName = selectedGoodsReceipt?.supplier_name ?? readMetaText(selectedGoodsReceipt?.meta_json, "supplier_name") ?? "-";
      const grDateRaw = selectedGoodsReceipt?.document_date ?? selectedGoodsReceipt?.posting_date ?? null;
      const quantity = selectedGoodsReceiptItem.open_quantity ?? selectedGoodsReceiptItem.quantity;

      return {
        documentNo,
        itemId: selectedGoodsReceiptItem.id,
        lineNo: selectedGoodsReceiptItem.external_item_ref ?? String(selectedGoodsReceiptItem.line_no),
        materialCode: selectedGoodsReceiptItem.material_code,
        materialName: selectedGoodsReceiptItem.material_name,
        batchCode: selectedGoodsReceiptItem.batch_code,
        suNo: selectedGoodsReceiptItem.su_no,
        quantity,
        uom: selectedGoodsReceiptItem.uom,
        poNumber,
        requestedBy,
        supplierCode,
        supplierName,
        grDate: formatDate(grDateRaw),
        labelDate: formatDate(previewMoment),
        labelTime: formatTime(previewMoment),
        qrPayload: [
          documentNo,
          selectedGoodsReceiptItem.material_code,
          quantity,
          selectedGoodsReceiptItem.uom,
          selectedGoodsReceiptItem.batch_code ?? "",
          selectedGoodsReceiptItem.su_no ?? "",
        ].join("|"),
      };
    }

    if (selectedPrintItem) {
      const document = goodsReceipts.find((receipt) => receipt.id === selectedPrintItem.document_id) ?? null;
      const documentNo = selectedPrintItem.document_no;
      const poNumber = document?.external_reference_no ?? readMetaText(document?.meta_json, "po_number") ?? "-";
      const requestedBy = readMetaText(document?.meta_json, "requested_by") ?? auth.user?.full_name ?? "-";
      const supplierCode = document?.supplier_code ?? readMetaText(document?.meta_json, "supplier_code") ?? "-";
      const supplierName = document?.supplier_name ?? readMetaText(document?.meta_json, "supplier_name") ?? "-";
      const grDateRaw = document?.document_date ?? document?.posting_date ?? null;
      const quantity = selectedPrintItem.open_quantity ?? selectedPrintItem.quantity;

      return {
        documentNo,
        itemId: selectedPrintItem.item_id,
        lineNo: String(selectedPrintItem.line_no),
        materialCode: selectedPrintItem.material_code,
        materialName: selectedPrintItem.material_name,
        batchCode: selectedPrintItem.batch_code,
        suNo: selectedPrintItem.su_no,
        quantity,
        uom: selectedPrintItem.uom,
        poNumber,
        requestedBy,
        supplierCode,
        supplierName,
        grDate: formatDate(grDateRaw),
        labelDate: formatDate(previewMoment),
        labelTime: formatTime(previewMoment),
        qrPayload: [
          documentNo,
          selectedPrintItem.material_code,
          quantity,
          selectedPrintItem.uom,
          selectedPrintItem.batch_code ?? "",
          selectedPrintItem.su_no ?? "",
        ].join("|"),
      };
    }

    return null;
  }, [auth.user?.full_name, goodsReceipts, labelPreviewStamp, selectedGoodsReceipt, selectedGoodsReceiptItem, selectedPrintItem]);

  useEffect(() => {
    if (!printTarget && isLabelPreviewOpen) {
      setIsLabelPreviewOpen(false);
    }
  }, [isLabelPreviewOpen, printTarget]);

  const menuGroups = useMemo<WorkspaceMenuGroup[]>(
    () => {
      const groups: WorkspaceMenuGroup[] = [
      {
        key: "overview",
        label: "Overview",
        hint: "Command center and queue snapshot",
        visible: true,
        items: [],
      },
      {
        key: "inbound",
        label: "Inbound Process",
        hint: "GR list, label print, reprint, and PutAway",
        visible: canViewLabels || canViewTasks,
        badge: goodsReceipts.length,
        items: [
          {
            key: "goods-receipts",
            label: "Goods Received List",
            hint: "Goods received entries",
            pageKey: "goods-receipts",
            visible: canViewLabels,
            badge: goodsReceipts.length,
          },
          {
            key: "label-print",
            label: "Label Print",
            hint: canPrintLabels ? "Open GR list and print labels" : "Read-only print queue",
            pageKey: "label-print",
            visible: canViewLabels,
            badge: pendingPrintItems.length,
          },
          {
            key: "reprint",
            label: "Label Reprint",
            hint: "Open label list and submit reprint",
            pageKey: "reprint",
            visible: canReprintLabels,
            badge: labels.length,
          },
          {
            key: "putaway",
            label: "Putaway",
            hint: canConfirmTasks
              ? (canScanTasks ? "Open GR list and scan / confirm bin" : "Open GR list and confirm bin")
              : "View open tasks",
            pageKey: "putaway",
            visible: canViewTasks,
            badge: putawayTasks.length,
          },
        ],
      },
      {
        key: "stock",
        label: "Bin Stock",
        hint: "Warehouse stock and empty bins",
        visible: canViewInventory,
        badge: inventoryQuants.length,
        items: [
          {
            key: "stock-view",
            label: "Bin Stock",
            hint: "Available quantities",
            pageKey: "stock-view",
            visible: canViewInventory,
            badge: inventoryQuants.length,
          },
          {
            key: "empty-bins",
            label: "Empty Bins",
            hint: "Free bin capacity",
            pageKey: "empty-bins",
            visible: canViewInventory,
            badge: emptyBins.length,
          },
        ],
      },
      {
        key: "transfer",
        label: "Transfer Operations",
        hint: "Internal warehouse movement documents",
        visible: canViewTasks,
        badge: binTransfers.length + plantTransfers.length,
        items: [
          {
            key: "bin-transfer",
            label: "Bin-to-Bin Transfer",
            hint: "Internal bin movement",
            pageKey: "bin-transfer",
            visible: canViewTasks,
            badge: binTransfers.length,
          },
          {
            key: "plant-transfer",
            label: "Plant-to-Plant Transfer",
            hint: "Cross-plant transfer",
            pageKey: "plant-transfer",
            visible: canViewTasks,
            badge: plantTransfers.length,
          },
          {
            key: "storage-location-transfer",
            label: "Storage Location Transfer",
            hint: "Planned in backend",
            pageKey: "storage-location-transfer",
            visible: canViewTasks,
            badge: "Planned",
          },
        ],
      },
      {
        key: "issue",
        label: "Issue Process",
        hint: "Reservations, orders, and pick confirmation",
        visible: canViewTasks,
        badge: issueDocuments.length,
        items: [
          {
            key: "issue-documents",
            label: "Issue Documents",
            hint: canConfirmTasks ? "Create tasks" : "View demand documents",
            pageKey: "issue-documents",
            visible: canViewTasks,
            badge: issueDocuments.length,
          },
          {
            key: "issue-execution",
            label: "Issue Execution",
            hint: canConfirmTasks
              ? (canScanTasks ? "Scan / confirm picks" : "Confirm picks")
              : "View task queue",
            pageKey: "issue-execution",
            visible: canViewTasks,
            badge: issueExecutionTasks.length,
          },
        ],
      },
      {
        key: "return",
        label: "Return Process",
        hint: "Reservation, order, and supplier returns",
        visible: canViewTasks,
        badge: returnOrders.length + returnReservations.length + supplierReturns.length,
        items: [
          {
            key: "return-reservation",
            label: "Return Against Reservation",
            hint: "Reservation returns",
            pageKey: "return-reservation",
            visible: canViewTasks,
            badge: returnReservations.length,
          },
          {
            key: "return-order",
            label: "Return Against Order",
            hint: "Order returns",
            pageKey: "return-order",
            visible: canViewTasks,
            badge: returnOrders.length,
          },
          {
            key: "supplier-return",
            label: "Supplier Return",
            hint: "Vendor return documents",
            pageKey: "supplier-return",
            visible: canViewTasks,
            badge: supplierReturns.length,
          },
        ],
      },
      {
        key: "physical",
        label: "Inventory Count",
        hint: "Count and verify stock differences",
        visible: canViewPhysical,
        badge: physicalDocs.length,
        items: [
          {
            key: "physical-documents",
            label: "Inventory Count Documents",
            hint: "Count sessions",
            pageKey: "physical-documents",
            visible: canViewPhysical,
            badge: physicalDocs.length,
          },
          {
            key: "physical-counts",
            label: "Count and Verify",
            hint: canVerifyPhysical ? "Count and verify items" : "Counting view",
            pageKey: "physical-counts",
            visible: canViewPhysical,
            badge: physicalItems.length,
          },
        ],
      },
      ];

      return groups
        .filter((group) => group.visible)
        .map((group) => ({ ...group, items: group.items.filter((item) => item.visible) }));
    },
    [
      canConfirmTasks,
      canPrintLabels,
      canReprintLabels,
      canViewInventory,
      canViewLabels,
      canViewPhysical,
      canViewTasks,
      canVerifyPhysical,
      emptyBins.length,
      goodsReceipts.length,
      issueDocuments.length,
      issueExecutionTasks.length,
      inventoryQuants.length,
      labels.length,
      pendingPrintItems.length,
      physicalDocs.length,
      physicalItems.length,
      plantTransfers.length,
      putawayTasks.length,
      returnOrders.length,
      returnReservations.length,
      supplierReturns.length,
      binTransfers.length,
    ],
  );

  const visiblePageKeys = useMemo<WorkspacePageKey[]>(
    () => ["overview", ...menuGroups.flatMap((group) => group.items.map((item) => item.pageKey))],
    [menuGroups],
  );
  const visibleMenuItems = useMemo<WorkspaceMenuItem[]>(
    () => [
      {
        key: "overview",
        label: "Dashboard",
        hint: "Command center",
        pageKey: "overview",
        visible: true,
      },
      ...menuGroups.flatMap((group) => group.items),
    ],
    [menuGroups],
  );
  const sidebarSections = useMemo<WorkspaceSidebarSection[]>(
    () => {
      const groupMap = new Map(menuGroups.map((group) => [group.key, group]));

      return [
        {
          key: "receiving",
          label: "Receiving",
          items: groupMap.get("inbound")?.items ?? [],
        },
        {
          key: "inventory",
          label: "Inventory",
          items: [
            ...(groupMap.get("stock")?.items ?? []),
            ...(groupMap.get("physical")?.items ?? []).map((item) =>
              item.pageKey === "physical-documents"
                ? { ...item, label: "Physical Inventory" }
                : item,
            ),
          ],
        },
        {
          key: "transfers",
          label: "Transfers",
          items: groupMap.get("transfer")?.items ?? [],
        },
        {
          key: "issue-return",
          label: "Issue & Return",
          items: [...(groupMap.get("issue")?.items ?? []), ...(groupMap.get("return")?.items ?? [])],
        },
      ].filter((section) => section.items.length > 0);
    },
    [menuGroups],
  );

  const pageParam = searchParams.get("page");
  const requestedPage = isWorkspacePageKey(pageParam) ? pageParam : "overview";
  const activePage = visiblePageKeys.includes(requestedPage) ? requestedPage : "overview";
  const activePageMeta = WORKSPACE_PAGE_META[activePage];
  const activeTab = activePageMeta.groupKey;
  const activeModule = activeTab === "overview" ? null : availableModules.find((module) => module.key === activeTab) ?? null;
  const activeGroupLabel =
    activePage === "overview"
      ? "Overview"
      : sidebarSections.find((section) => section.items.some((item) => item.pageKey === activePage))?.label ??
        "Overview";
  const pageHeading = activePage === "overview" ? "Dashboard" : activePageMeta.title;
  const workspaceUserName = auth.user?.full_name ?? "Warehouse user";
  const workspaceUserRole = auth.user?.role ?? "Warehouse operator";
  const workspaceOrgUnit = auth.user?.org_unit ?? "TAKEDA";
  const workspacePlantName = titleCaseWords(workspaceOrgUnit);
  const workspaceUserInitials = initialsFromName(workspaceUserName);
  const workspaceWarehouseCode =
    firstDefinedText(
      selectedGoodsReceipt?.warehouse_code,
      activePutawayTask?.warehouse_code,
      inventoryQuants[0]?.warehouse_code,
      emptyBins[0]?.warehouse_code,
      goodsReceipts[0]?.warehouse_code,
    ) ?? "WMSD-WH1";
  const stockMaterialCount = new Set(inventoryQuants.map((quant) => quant.material_code)).size;
  const isDesktopSidebarCollapsed = !isMobileShell && isSidebarCollapsed;
  const showSidebarMenuIcons = isDesktopSidebarCollapsed;

  useEffect(() => {
    if (!isUserMenuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (userMenuRef.current?.contains(event.target as Node)) {
        return;
      }

      setIsUserMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isUserMenuOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mediaQuery = window.matchMedia("(max-width: 1360px)");
    const syncMobileShell = (matches: boolean) => {
      setIsMobileShell(matches);
      if (!matches) {
        setIsMobileSidebarOpen(false);
      }
    };
    const handleChange = () => {
      syncMobileShell(mediaQuery.matches);
    };

    syncMobileShell(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
      };
    }

    mediaQuery.addListener(handleChange);
    return () => {
      mediaQuery.removeListener(handleChange);
    };
  }, []);

  useEffect(() => {
    if (!isMobileShell || !isMobileSidebarOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileShell, isMobileSidebarOpen]);

  useEffect(() => {
    setIsUserMenuOpen(false);
    setIsMobileSidebarOpen(false);
  }, [activePage]);

  useEffect(() => {
    if (requestedPage === activePage) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    if (activePage === "overview") {
      nextParams.delete("page");
    } else {
      nextParams.set("page", activePage);
    }
    setSearchParams(nextParams, { replace: true });
  }, [activePage, requestedPage, searchParams, setSearchParams]);

  function openWorkspacePage(pageKey: WorkspacePageKey, options?: { putawayStage?: "list" | "detail" }) {
    setIsGoodsReceiptDetailsOpen(false);
    if (isMobileShell) {
      setIsMobileSidebarOpen(false);
    }

    if (pageKey === "putaway") {
      setPutawayEntryStage(options?.putawayStage ?? "list");
    }

    const nextParams = new URLSearchParams(searchParams);
    if (pageKey === "overview") {
      nextParams.delete("page");
    } else {
      nextParams.set("page", pageKey);
    }

    setSearchParams(nextParams);
  }
  if (loading) {
    return (
      <main className="screen-center">
        <div className="loading-panel">
          <span className="dot-pulse" />
          <p>Loading warehouse workspace...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="workspace-web-shell">
      <div
        className={
          isDesktopSidebarCollapsed
            ? "shell-layout workspace-shell-layout workspace-shell-layout--collapsed"
            : "shell-layout workspace-shell-layout"
        }
      >
        <aside
          className={
            [
              "shell-sidebar",
              "workspace-sidebar",
              "workspace-shell-sidebar",
              isDesktopSidebarCollapsed ? "workspace-shell-sidebar--collapsed" : "",
              isMobileShell ? "workspace-shell-sidebar--mobile" : "",
              isMobileShell && !isMobileSidebarOpen ? "workspace-shell-sidebar--mobile-hidden" : "",
            ]
              .filter(Boolean)
              .join(" ")
          }
        >
          <div className="workspace-sidebar-main">
            <div className="sidebar-brand">
              <span className="workspace-brand-mark">WM</span>
              <div>
                <strong>WMSD</strong>
                {!isDesktopSidebarCollapsed ? <p>Warehouse Management</p> : null}
              </div>
            </div>

            <nav className="workspace-menu">
              <button
                type="button"
                className={activePage === "overview" ? "workspace-submenu-item workspace-menu-item workspace-nav-item active" : "workspace-submenu-item workspace-menu-item workspace-nav-item"}
                onClick={() => openWorkspacePage("overview")}
                title="Dashboard"
              >
                {showSidebarMenuIcons ? (
                  <span className="workspace-nav-item__icon">
                    <WorkspaceIcon name={workspaceNavIconName("overview")} />
                  </span>
                ) : null}
                {!isDesktopSidebarCollapsed ? (
                  <span className="workspace-nav-item__copy">
                    <span>Dashboard</span>
                  </span>
                ) : null}
              </button>

              {sidebarSections.map((group) => (
                <section key={group.key} className="workspace-nav-section">
                  {!isDesktopSidebarCollapsed ? (
                    <span className="sidebar-section-label">{group.label}</span>
                  ) : null}
                  <div className="workspace-nav-section__items">
                    {group.items.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={activePage === item.pageKey ? "workspace-submenu-item workspace-menu-item workspace-nav-item active" : "workspace-submenu-item workspace-menu-item workspace-nav-item"}
                        onClick={() => openWorkspacePage(item.pageKey)}
                        title={item.label}
                      >
                        {showSidebarMenuIcons ? (
                          <span className="workspace-nav-item__icon">
                            <WorkspaceIcon name={workspaceNavIconName(item.pageKey)} />
                          </span>
                        ) : null}
                        {!isDesktopSidebarCollapsed ? (
                          <>
                            <span className="workspace-nav-item__copy">
                              <span>{item.label}</span>
                            </span>
                          </>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </nav>
          </div>

          <div className="sidebar-footer">
            {!isDesktopSidebarCollapsed && auth.canOpenAdmin ? (
              <Link className="sidebar-utility-link" to="/admin">
                Open admin panel
              </Link>
            ) : null}
            <button type="button" className="workspace-nav-item workspace-nav-item--logout" onClick={() => auth.logout()}>
              {showSidebarMenuIcons ? (
                <span className="workspace-nav-item__icon">
                  <WorkspaceIcon name="logout" />
                </span>
              ) : null}
              {!isDesktopSidebarCollapsed ? <span className="workspace-nav-item__copy"><span>Log Out</span></span> : null}
            </button>
          </div>
        </aside>

        {isMobileShell && isMobileSidebarOpen ? (
          <button
            type="button"
            className="workspace-shell-backdrop"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-label="Close navigation"
          />
        ) : null}

        <section className="shell-content workspace-content-shell">
          <header className="workspace-page-bar">
            <div className="workspace-page-bar-leading">
              <button
                type="button"
                className="workspace-sidebar-toggle"
                onClick={() => {
                  if (isMobileShell) {
                    setIsMobileSidebarOpen((current) => !current);
                    return;
                  }

                  setIsSidebarCollapsed((current) => !current);
                }}
                aria-label={
                  isMobileShell
                    ? isMobileSidebarOpen
                      ? "Close navigation"
                      : "Open navigation"
                    : isDesktopSidebarCollapsed
                      ? "Expand navigation"
                      : "Collapse navigation"
                }
                aria-expanded={isMobileShell ? isMobileSidebarOpen : !isDesktopSidebarCollapsed}
              >
                <WorkspaceIcon name="menu" />
              </button>
              <div className="workspace-page-bar-copy">
                <span className="workspace-page-kicker">{activeGroupLabel}</span>
                <h1>{pageHeading}</h1>
              </div>
            </div>
            <div className="workspace-page-bar-meta">
              <div className="workspace-user-menu" ref={userMenuRef}>
                <button
                  type="button"
                  className="workspace-user-menu__trigger"
                  onClick={() => setIsUserMenuOpen((current) => !current)}
                  aria-expanded={isUserMenuOpen}
                  aria-haspopup="menu"
                >
                  <span className="workspace-page-avatar">{workspaceUserInitials}</span>
                  <span className="workspace-user-menu__name">{workspaceUserName}</span>
                  <span className="workspace-page-identity__chevron">
                    <WorkspaceIcon name="chevron-down" />
                  </span>
                </button>

                {isUserMenuOpen ? (
                  <div className="workspace-user-menu__panel" role="menu">
                    <div className="workspace-user-menu__summary">
                      <strong>{workspaceUserName}</strong>
                      <span>{workspaceUserRole}</span>
                    </div>

                    <div className="workspace-user-menu__details">
                      <div className="workspace-user-menu__detail">
                        <span className="workspace-user-menu__detail-icon">
                          <WorkspaceIcon name="plant" />
                        </span>
                        <div>
                          <small>Plant</small>
                          <strong>{workspacePlantName}</strong>
                        </div>
                      </div>
                      <div className="workspace-user-menu__detail">
                        <span className="workspace-user-menu__detail-icon">
                          <WorkspaceIcon name="warehouse" />
                        </span>
                        <div>
                          <small>Warehouse</small>
                          <strong>{workspaceWarehouseCode}</strong>
                        </div>
                      </div>
                      <div className="workspace-user-menu__detail">
                        <span className="workspace-user-menu__detail-icon">
                          <WorkspaceIcon name="role" />
                        </span>
                        <div>
                          <small>Role</small>
                          <strong>{workspaceUserRole}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="workspace-user-menu__actions">
                      {auth.canOpenAdmin ? (
                        <Link className="workspace-user-menu__action workspace-user-menu__action--link" to="/admin">
                          Open admin panel
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        className="workspace-user-menu__action"
                        onClick={() => auth.logout()}
                      >
                        <WorkspaceIcon name="logout" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          {flash ? (
            <div className={flash.type === "error" ? "form-error" : "inline-note"}>{flash.text}</div>
          ) : null}

          {/* <section className="workspace-stage-header">
            <div>
              <span className="eyebrow">Selected area</span>
              <h2>{activePageMeta.title}</h2>
            </div>
            <p>{activePageMeta.description}</p>
          </section> */}

          <section className="workspace-stage">
        {activePage === "overview" ? (
          <WorkspaceOverviewSection
            canViewInventory={canViewInventory}
            dashboardSummary={dashboardSummary}
            emptyBins={emptyBins}
            goodsReceipts={goodsReceipts}
            occupiedBinCount={occupiedBinCount}
            occupiedBinSummaries={occupiedBinSummaries}
            pendingPrintItemsCount={pendingPrintItems.length}
            putawayTasksCount={putawayTasks.length}
          />
        ) : null}

        {activeTab === "inbound" ? (
          <WorkspaceInboundSection
            activePage={activePage as "goods-receipts" | "label-print" | "reprint" | "putaway"}
            activePutawayTask={activePutawayTask}
            availablePutawayBins={availablePutawayBins}
            canConfirmTasks={canConfirmTasks}
            canPrintLabels={canPrintLabels}
            canReprintLabels={canReprintLabels}
            canScanTasks={canScanTasks}
            canViewLabels={canViewLabels}
            canViewTasks={canViewTasks}
            goodsReceiptImportFile={goodsReceiptImportFile}
            goodsReceiptImportInputKey={goodsReceiptImportInputKey}
            goodsReceiptImportResult={goodsReceiptImportResult}
            goodsReceiptItems={goodsReceiptItems}
            goodsReceipts={goodsReceipts}
            isGoodsReceiptDetailsOpen={isGoodsReceiptDetailsOpen}
            labels={labels}
            pendingPrintItems={pendingPrintItems}
            printCopies={printCopies}
            printTarget={printTarget}
            printerName={printerName}
            putawayConfirmQty={putawayConfirmQty}
            putawayDestinationBinCode={putawayDestinationBinCode}
            putawayDestinationBinId={putawayDestinationBinId}
            putawayDestinationBinInput={putawayDestinationBinInput}
            putawayEntryStage={putawayEntryStage}
            putawayFeedback={putawayFeedback}
            putawayMaterialScanInput={putawayMaterialScanInput}
            putawayMaterialScanProgress={putawayMaterialScanProgress}
            putawayRemainingQty={putawayRemainingQty}
            putawayTasks={putawayTasks}
            reprintCopies={reprintCopies}
            reprintReason={reprintReason}
            selectedGoodsReceipt={selectedGoodsReceipt}
            selectedGoodsReceiptItem={selectedGoodsReceiptItem}
            selectedLabel={selectedLabel}
            selectedPutawayBin={selectedPutawayBin}
            working={working}
            onCloseGoodsReceiptDetails={() => setIsGoodsReceiptDetailsOpen(false)}
            onConfirmPutawayTask={() => void handleConfirmPutawayTask()}
            onDownloadGoodsReceiptTemplate={() => void handleDownloadGoodsReceiptTemplate()}
            onEditGoodsReceipt={(document) => void openGoodsReceiptEditModal(document)}
            onGoodsReceiptImportFileChange={(file) => setGoodsReceiptImportFile(file)}
            onHandleImportGoodsReceipts={() => void handleImportGoodsReceipts()}
            onHandleOpenGoodsReceipt={(document) => void handleOpenGoodsReceipt(document)}
            onOpenGoodsReceiptDetails={(document) => void openGoodsReceiptDetailsModal(document)}
            onHandleReprintLabel={() => void handleReprintLabel()}
            onOpenGoodsReceiptCreateModal={() => void openGoodsReceiptCreateModal()}
            onOpenLabelPreview={openLabelPreview}
            onOpenLabelPrintPage={() => openWorkspacePage("label-print")}
            onOpenPutawayTaskPage={openPutawayTaskPage}
            onOpenPutawayBinScanner={() => setCameraScanTarget("putaway-bin")}
            onOpenPutawayMaterialScanner={() => setCameraScanTarget("putaway-material")}
            onPutawayBinInputChange={(value) => {
              setPutawayDestinationBinInput(value.toUpperCase());
              setPutawayFeedback(null);
            }}
            onPutawayConfirmQtyChange={setPutawayConfirmQty}
            onPutawayMaterialInputChange={(value) => {
              setPutawayMaterialScanInput(value);
              setPutawayFeedback(null);
            }}
            onReprintCopiesChange={setReprintCopies}
            onReprintReasonChange={setReprintReason}
            onSelectGoodsReceiptItem={setSelectedGoodsReceiptItem}
            onSelectLabel={setSelectedLabel}
            onSelectPrintCopies={setPrintCopies}
            onSelectPrinterName={setPrinterName}
            onStartLabelPrintForDocument={openLabelPrintForDocument}
            onStartLabelPrintForItem={openLabelPrintForItem}
            onSelectPutawayTask={focusTask}
            onSelectSuggestedPutawayBin={(binCode) => void handleValidatePutawayBin(binCode)}
            onValidatePutawayBin={() => void handleValidatePutawayBin()}
          />
        ) : null}

        {activeTab === "stock" ? (
          <WorkspaceStockSection
            activePage={activePage as "stock-view" | "empty-bins"}
            emptyBins={emptyBins}
            inventoryQuants={inventoryQuants}
            stockMaterialCount={stockMaterialCount}
            warehouseCoverageCount={warehouseCoverageCount}
          />
        ) : null}

        {activeTab === "transfer" ? (
          <WorkspaceTransferSection
            activePage={activePage as "bin-transfer" | "plant-transfer" | "storage-location-transfer"}
            binTransferFeedback={binTransferFeedback}
            binTransferFromBinCode={binTransferFromBinCode}
            binTransferMaterialQuery={binTransferMaterialQuery}
            binTransferQuantity={binTransferQuantity}
            binTransferReferenceNo={binTransferReferenceNo}
            binTransferRemarks={binTransferRemarks}
            binTransferToBinCode={binTransferToBinCode}
            binTransfers={binTransfers}
            canConfirmTasks={canConfirmTasks}
            canViewInventory={canViewInventory}
            plantTransferFeedback={plantTransferFeedback}
            plantTransferFromBinCode={plantTransferFromBinCode}
            plantTransferMaterialQuery={plantTransferMaterialQuery}
            plantTransferQuantity={plantTransferQuantity}
            plantTransferReferenceNo={plantTransferReferenceNo}
            plantTransferRemarks={plantTransferRemarks}
            plantTransferToBinCode={plantTransferToBinCode}
            plantTransfers={plantTransfers}
            selectedBinTransfer={selectedBinTransfer}
            selectedBinTransferItems={selectedBinTransferItems}
            selectedBinTransferQuant={selectedBinTransferQuant}
            selectedBinTransferQuantId={selectedBinTransferQuantId}
            selectedPlantTransfer={selectedPlantTransfer}
            selectedPlantTransferDestination={selectedPlantTransferDestination}
            selectedPlantTransferItems={selectedPlantTransferItems}
            selectedPlantTransferQuant={selectedPlantTransferQuant}
            selectedPlantTransferQuantId={selectedPlantTransferQuantId}
            suggestedPlantTransferBins={suggestedPlantTransferBins}
            suggestedTransferBins={suggestedTransferBins}
            transferSourceCandidates={transferSourceCandidates}
            plantTransferSourceCandidates={plantTransferSourceCandidates}
            working={working}
            onBinTransferFromBinCodeChange={(value) => {
              setBinTransferFromBinCode(value.toUpperCase());
              setBinTransferFeedback(null);
            }}
            onBinTransferMaterialQueryChange={(value) => {
              setBinTransferMaterialQuery(value.toUpperCase());
              setBinTransferFeedback(null);
            }}
            onBinTransferQuantityChange={(value) => {
              setBinTransferQuantity(value);
              setBinTransferFeedback(null);
            }}
            onBinTransferReferenceNoChange={(value) => setBinTransferReferenceNo(value.toUpperCase())}
            onBinTransferRemarksChange={setBinTransferRemarks}
            onBinTransferToBinCodeChange={(value) => {
              setBinTransferToBinCode(value.toUpperCase());
              setBinTransferFeedback(null);
            }}
            onOpenBinTransferBinScanner={() => setCameraScanTarget("bin-transfer-bin")}
            onOpenBinTransferDocument={(document) => void handleOpenBinTransferDocument(document)}
            onOpenBinTransferMaterialScanner={() => setCameraScanTarget("bin-transfer-material")}
            onOpenPlantTransferDocument={(document) => void handleOpenPlantTransferDocument(document)}
            onPlantTransferFromBinCodeChange={(value) => {
              setPlantTransferFromBinCode(value.toUpperCase());
              setPlantTransferFeedback(null);
            }}
            onPlantTransferMaterialQueryChange={(value) => {
              setPlantTransferMaterialQuery(value.toUpperCase());
              setPlantTransferFeedback(null);
            }}
            onPlantTransferQuantityChange={(value) => {
              setPlantTransferQuantity(value);
              setPlantTransferFeedback(null);
            }}
            onPlantTransferReferenceNoChange={(value) => setPlantTransferReferenceNo(value.toUpperCase())}
            onPlantTransferRemarksChange={setPlantTransferRemarks}
            onPlantTransferToBinCodeChange={(value) => {
              setPlantTransferToBinCode(value.toUpperCase());
              setPlantTransferFeedback(null);
            }}
            onSelectBinTransferSource={selectBinTransferSource}
            onSelectPlantTransferMaterial={handleSelectPlantTransferMaterial}
            onSelectPlantTransferSource={selectPlantTransferSource}
            onSubmitBinTransfer={() => void handleSubmitBinTransfer()}
            onSubmitPlantTransfer={() => void handleSubmitPlantTransfer()}
          />
        ) : null}

        {activeTab === "issue" ? (
          <WorkspaceIssueSection
            activePage={activePage as "issue-documents" | "issue-execution"}
            activeIssueTask={activeIssueTask}
            canConfirmTasks={canConfirmTasks}
            issueConfirmQty={issueConfirmQty}
            issueDocuments={issueDocuments}
            issueExecutionTasks={issueExecutionTasks}
            issueStorageUnitId={issueStorageUnitId}
            selectedIssueDocument={selectedIssueDocument}
            taskDueAt={taskDueAt}
            taskPriority={taskPriority}
            working={working}
            onConfirmIssueTask={() => void handleConfirmIssueTask()}
            onCreateTasks={() => void handleCreateTasks()}
            onIssueConfirmQtyChange={setIssueConfirmQty}
            onIssueStorageUnitIdChange={setIssueStorageUnitId}
            onSelectIssueDocument={setSelectedIssueDocument}
            onSelectIssueTask={focusTask}
            onTaskDueAtChange={setTaskDueAt}
            onTaskPriorityChange={setTaskPriority}
          />
        ) : null}

        {activeTab === "return" ? (
          <WorkspaceReturnSection
            activePage={activePage as "return-reservation" | "return-order" | "supplier-return"}
            returnOrders={returnOrders}
            returnReservations={returnReservations}
            supplierReturns={supplierReturns}
          />
        ) : null}

        {activeTab === "physical" ? (
          <WorkspacePhysicalSection
            activePage={activePage as "physical-documents" | "physical-counts"}
            canCountPhysical={canCountPhysical}
            canVerifyPhysical={canVerifyPhysical}
            countRemarks={countRemarks}
            countedQty={countedQty}
            physicalDocs={physicalDocs}
            physicalItems={physicalItems}
            selectedPhysicalDoc={selectedPhysicalDoc}
            selectedPhysicalItem={selectedPhysicalItem}
            verifyRemarks={verifyRemarks}
            working={working}
            onCountItem={() => void handleCountItem()}
            onCountRemarksChange={setCountRemarks}
            onCountedQtyChange={setCountedQty}
            onGeneratePiItems={() => void handleGeneratePiItems()}
            onOpenPhysicalDoc={(document) => void handleOpenPhysicalDoc(document)}
            onSelectPhysicalItem={handleSelectPhysicalItem}
            onVerifyItem={() => void handleVerifyItem()}
            onVerifyRemarksChange={setVerifyRemarks}
          />
        ) : null}
          </section>

          {isGoodsReceiptCreateOpen ? (
            <div
              className="modal-overlay"
              role="dialog"
              aria-modal="true"
              aria-labelledby="goods-receipt-form-title"
            >
              <div className="modal-card goods-receipt-create-modal">
                <div className="panel-head">
                  <div>
                    <h3 id="goods-receipt-form-title">
                      {goodsReceiptFormMode === "edit" ? "Edit goods receipt" : "Create goods receipt"}
                    </h3>
                    <p className="muted-copy">
                      Use existing plant, warehouse, supplier, and receiving-bin masters. Add material lines directly here instead of only using Excel import.
                    </p>
                  </div>
                  <div className="action-row modal-actions">
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => closeGoodsReceiptFormModal()}
                      disabled={working === "goods-receipt-create" || working === "goods-receipt-update"}
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleSaveGoodsReceipt()}
                      disabled={working === "goods-receipt-create" || working === "goods-receipt-update"}
                    >
                      {working === "goods-receipt-create"
                        ? "Creating..."
                        : working === "goods-receipt-update"
                          ? "Saving..."
                          : goodsReceiptFormMode === "edit"
                            ? "Save changes"
                            : "Create GR"}
                    </button>
                  </div>
                </div>

                <div className="goods-receipt-create-body">
                  <div className="inline-note">
                    Material code can be an existing material or a new one. PO is optional. If the code is new, fill
                    material name and base UOM in that line.
                  </div>

                  <div className="form-grid goods-receipt-create-grid">
                    <label>
                      <span>GR number</span>
                      <input
                        value={goodsReceiptForm.document_no}
                        onChange={(event) => updateGoodsReceiptForm("document_no", event.target.value.toUpperCase())}
                        placeholder="Leave blank for auto number"
                      />
                    </label>
                    <label>
                      <span>Posting date</span>
                      <input
                        type="date"
                        value={goodsReceiptForm.posting_date}
                        onChange={(event) => updateGoodsReceiptForm("posting_date", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Document date</span>
                      <input
                        type="date"
                        value={goodsReceiptForm.document_date}
                        onChange={(event) => updateGoodsReceiptForm("document_date", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Plant</span>
                      <select
                        value={goodsReceiptForm.plant_code}
                        onChange={(event) => updateGoodsReceiptForm("plant_code", event.target.value)}
                      >
                        <option value="">Select plant</option>
                        {goodsReceiptPlants.map((plant) => (
                          <option key={plant.id} value={plant.code}>
                            {plant.code} - {plant.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Warehouse</span>
                      <select
                        value={goodsReceiptForm.warehouse_code}
                        onChange={(event) => updateGoodsReceiptForm("warehouse_code", event.target.value)}
                      >
                        <option value="">Select warehouse</option>
                        {goodsReceiptWarehouses.map((warehouse) => (
                          <option key={warehouse.id} value={warehouse.warehouse_code}>
                            {warehouse.warehouse_code} - {warehouse.warehouse_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Supplier</span>
                      <select
                        value={goodsReceiptForm.supplier_code}
                        onChange={(event) => updateGoodsReceiptForm("supplier_code", event.target.value)}
                      >
                        <option value="">Select supplier</option>
                        {goodsReceiptSuppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.supplier_code}>
                            {supplier.supplier_code} - {supplier.supplier_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Load from PO (optional)</span>
                      <select
                        value={goodsReceiptForm.purchase_order_id}
                        onChange={(event) => {
                          const nextValue = event.target.value;
                          updateGoodsReceiptForm("purchase_order_id", nextValue);
                          if (nextValue) {
                            applyPurchaseOrderToGoodsReceiptForm(nextValue);
                          }
                        }}
                      >
                        <option value="">Select PO to autofill</option>
                        {goodsReceiptPurchaseOrders.map((purchaseOrder) => (
                          <option key={purchaseOrder.id} value={purchaseOrder.id}>
                            {purchaseOrder.po_number} - {purchaseOrder.supplier_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Reference no. (optional)</span>
                      <input
                        value={goodsReceiptForm.po_reference_no}
                        onChange={(event) => updateGoodsReceiptForm("po_reference_no", event.target.value)}
                        placeholder="Optional PO or external reference"
                      />
                    </label>
                    <label className="full-span">
                      <span>Remarks</span>
                      <textarea
                        rows={2}
                        value={goodsReceiptForm.remarks}
                        onChange={(event) => updateGoodsReceiptForm("remarks", event.target.value)}
                        placeholder="Optional GR remarks"
                      />
                    </label>
                  </div>

                  <datalist id="gr-material-codes">
                    {goodsReceiptMaterials.map((material) => (
                      <option key={material.id} value={material.material_code}>
                        {material.material_name}
                      </option>
                    ))}
                  </datalist>
                  <datalist id="gr-bin-codes">
                    {goodsReceiptBins.map((bin) => (
                      <option key={bin.id} value={bin.bin_code}>
                        {bin.bin_name}
                      </option>
                    ))}
                  </datalist>

                  <div className="panel-head panel-head--nested">
                    <div>
                      <h4>GR line items</h4>
                      <p className="muted-copy">Add material rows that belong to this goods receipt document.</p>
                    </div>
                    <button type="button" className="secondary-button" onClick={() => addGoodsReceiptLine()}>
                      Add line
                    </button>
                  </div>

                  <div className="goods-receipt-line-stack">
                    {goodsReceiptForm.items.map((item, index) => {
                      const matchedMaterial = goodsReceiptMaterialMap.get(item.material_code);

                      return (
                        <section key={item.rowKey} className="goods-receipt-line-card">
                          <div className="panel-head panel-head--nested">
                            <div>
                              <h4>Line {index + 1}</h4>
                              <p className="muted-copy">
                                {matchedMaterial
                                  ? `Existing material: ${matchedMaterial.material_name}`
                                  : "Enter a new or existing material code."}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="ghost-button"
                              onClick={() => removeGoodsReceiptLine(item.rowKey)}
                              disabled={goodsReceiptForm.items.length === 1}
                            >
                              Remove
                            </button>
                          </div>

                          <div className="form-grid goods-receipt-line-grid">
                            <label>
                              <span>Material code</span>
                              <input
                                list="gr-material-codes"
                                value={item.material_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_code", event.target.value)
                                }
                                placeholder="WMSD-MAT-001"
                              />
                            </label>
                            <label>
                              <span>Material name</span>
                              <input
                                value={item.material_name}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_name", event.target.value)
                                }
                                placeholder="Required only for new material"
                              />
                            </label>
                            <label>
                              <span>Quantity</span>
                              <input
                                type="number"
                                min={0}
                                step="0.001"
                                value={item.quantity}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "quantity", event.target.value)
                                }
                                placeholder="0"
                              />
                            </label>
                            <label>
                              <span>UOM</span>
                              <input
                                value={item.uom}
                                onChange={(event) => updateGoodsReceiptLine(item.rowKey, "uom", event.target.value)}
                                placeholder="EA"
                              />
                            </label>
                            <label>
                              <span>Base UOM</span>
                              <input
                                value={item.base_uom}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "base_uom", event.target.value)
                                }
                                placeholder="EA"
                              />
                            </label>
                            <label>
                              <span>Material group</span>
                              <input
                                value={item.material_group}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_group", event.target.value)
                                }
                                placeholder="RAW"
                              />
                            </label>
                            <label>
                              <span>Batch code</span>
                              <input
                                value={item.batch_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "batch_code", event.target.value)
                                }
                                placeholder="Optional or required for batch-managed"
                              />
                            </label>
                            <label>
                              <span>Storage unit</span>
                              <input
                                value={item.su_no}
                                onChange={(event) => updateGoodsReceiptLine(item.rowKey, "su_no", event.target.value)}
                                placeholder="SU / pallet number"
                              />
                            </label>
                            <label>
                              <span>Receiving bin</span>
                              <input
                                list="gr-bin-codes"
                                value={item.from_bin_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "from_bin_code", event.target.value)
                                }
                                placeholder="Receiving / staging bin"
                              />
                            </label>
                            <label>
                              <span>Movement code</span>
                              <input
                                value={item.movement_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "movement_code", event.target.value)
                                }
                                placeholder="WMSD-101"
                              />
                            </label>
                            <label className="goods-receipt-line-toggle">
                              <input
                                type="checkbox"
                                checked={item.is_batch_managed}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "is_batch_managed", event.target.checked)
                                }
                              />
                              <span>Batch managed</span>
                            </label>
                            <label className="goods-receipt-line-toggle">
                              <input
                                type="checkbox"
                                checked={item.is_serial_managed}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "is_serial_managed", event.target.checked)
                                }
                              />
                              <span>Serial managed</span>
                            </label>
                            <label className="full-span">
                              <span>Material description</span>
                              <textarea
                                rows={2}
                                value={item.material_description}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_description", event.target.value)
                                }
                                placeholder="Optional material description"
                              />
                            </label>
                            <label className="full-span">
                              <span>Item text</span>
                              <textarea
                                rows={2}
                                value={item.item_text}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "item_text", event.target.value)
                                }
                                placeholder="Optional line text"
                              />
                            </label>
                          </div>
                        </section>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {isLabelPreviewOpen && printTarget ? (
            <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="label-preview-title">
              <div className="modal-card label-preview-modal">
                <div className="panel-head">
                  <div>
                    <h3 id="label-preview-title">Label preview</h3>
                    <p className="muted-copy">Receipt-style preview before final print.</p>
                  </div>
                  <div className="action-row modal-actions">
                    <button type="button" className="ghost-button" onClick={() => closeLabelPreview()}>
                      Close
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handlePrintPreviewAction()}
                      disabled={working === "print-labels" || !canPrintLabels}
                    >
                      {working === "print-labels" ? "Printing..." : "Print label"}
                    </button>
                  </div>
                </div>

                <div className="label-preview-print-area">
                  <article className="label-preview-sheet">
                    <div className="label-preview-qr-block">
                      <div className="label-preview-qr">
                        <LabelQrPreview value={printTarget.qrPayload} />
                      </div>
                    </div>

                    <div className="label-preview-fields">
                      <div className="label-preview-field">
                        <span>Material Code</span>
                        <strong>{printTarget.materialCode}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Material Description</span>
                        <strong>{printTarget.materialName}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>PO Number</span>
                        <strong>{printTarget.poNumber}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>PO Line Item Number</span>
                        <strong>{printTarget.lineNo}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Requested By</span>
                        <strong>{printTarget.requestedBy}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Received Quantity</span>
                        <strong>
                          {printTarget.quantity} {printTarget.uom}
                        </strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Date</span>
                        <strong>{printTarget.labelDate}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Time</span>
                        <strong>{printTarget.labelTime}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Supplier Code</span>
                        <strong>{printTarget.supplierCode}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Supplier Name</span>
                        <strong>{printTarget.supplierName}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>GR Number</span>
                        <strong>{printTarget.documentNo}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>GR Date</span>
                        <strong>{printTarget.grDate}</strong>
                      </div>
                    </div>

                    <div className="label-preview-meta">
                      <div>
                        <span>Batch</span>
                        <strong>{printTarget.batchCode ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Storage Unit</span>
                        <strong>{printTarget.suNo ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Label Copies</span>
                        <strong>{printCopies}</strong>
                      </div>
                      <div>
                        <span>Printer</span>
                        <strong>{printerName.trim() || "Browser print dialog"}</strong>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          ) : null}
          {cameraScanTarget ? (
            <CameraQrModal
              key={cameraScanTarget}
              title={
                cameraScanTarget === "putaway-material"
                  ? "Scan PutAway Material QR"
                  : cameraScanTarget === "putaway-bin"
                    ? "Scan PutAway Destination Bin"
                    : cameraScanTarget === "bin-transfer-material"
                      ? "Scan Transfer Material QR"
                      : "Scan Transfer Destination Bin"
              }
              onClose={() => setCameraScanTarget(null)}
              onResult={(value) => {
                const target = cameraScanTarget;
                setCameraScanTarget(null);

                if (target === "putaway-material") {
                  void handleValidatePutawayMaterialScan(value);
                  return;
                }

                if (target === "putaway-bin") {
                  void handleValidatePutawayBin(value);
                  return;
                }

                if (target === "bin-transfer-material") {
                  handleBinTransferMaterialScan(value);
                  return;
                }

                if (target === "bin-transfer-bin") {
                  handleBinTransferBinScan(value);
                }
              }}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}
